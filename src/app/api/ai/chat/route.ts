import {
  createAgentUIStream,
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage,
} from 'ai';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { aiMessages, aiThreads, type StoredPageContext } from '@/db/schema';
import { requireSession } from '@/lib/api/auth-guard';
import { createJiheiAgent } from '@/lib/ai/agent';
import { runLocalBusinessEngine } from '@/lib/ai/local-engine';
import { buildAgentPlan } from '@/lib/ai/orchestrator/planner';
import {
  createAgentRunRecord,
  finalizeAgentRunRecord,
  generateRunId,
  recordAgentRunSteps,
} from '@/lib/ai/orchestrator/run-tracker';
import { resolveAiProvider } from '@/lib/ai/provider';
import { loadActiveMemoriesForContext } from '@/lib/ai/tools/memory';
import type { AgentPlanCard, AgentPlanStep, RiskLevel } from '@/lib/ai/types';

function extractLastUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'user') {
      const texts = messages[i].parts
        .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
        .map((p) => p.text);
      return texts.join('\n').trim();
    }
  }
  return '';
}

function isContinuationTurn(messages: UIMessage[]): boolean {
  const last = messages[messages.length - 1];
  return Boolean(last && last.role === 'assistant');
}

async function persistAssistantMessage(
  threadId: string | undefined,
  parts: Array<Record<string, unknown>>
) {
  if (!threadId || !parts.length) return;
  try {
    await db.insert(aiMessages).values({
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      threadId,
      role: 'assistant',
      parts,
    });
    await db
      .update(aiThreads)
      .set({ updatedAt: new Date() })
      .where(eq(aiThreads.id, threadId));
  } catch (err) {
    console.warn('[ai/chat] persistAssistantMessage error:', err);
  }
}

function inferToolRisk(toolName: string, output?: unknown): RiskLevel {
  if (toolName === 'requestDeviceControl' || toolName === 'requestDeviceControlPending') {
    const out = output as Record<string, unknown> | undefined;
    return out?.actionKind === 'todo_push' ? 'L1' : 'L2';
  }
  if (toolName === 'draftBusinessAction') {
    const out = output as Record<string, unknown> | undefined;
    return out?.riskLevel === 'L2' ? 'L2' : 'L1';
  }
  if (toolName === 'pushTodoTask') return 'L1';
  return 'L0';
}

export async function POST(req: Request) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const body = (await req.json()) as {
    messages?: UIMessage[];
    scenario?: string;
    threadId?: string;
    modelId?: string;
    activeSectionId?: string;
    pageContext?: StoredPageContext | null;
  };

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const scenario = body.scenario ?? 'analysis';
  const threadId = body.threadId?.trim() || undefined;
  const requestedModelId = body.modelId?.trim() || undefined;
  const activeSectionId = body.activeSectionId?.trim() || 'all';
  const pageContext = body.pageContext ?? null;
  const lastUserText = extractLastUserText(messages);
  const continuation = isContinuationTurn(messages);

  // Only persist newly submitted user turns (avoid duplicate writes on tool-approval continuation)
  if (threadId && lastUserText && !continuation) {
    try {
      await db
        .insert(aiMessages)
        .values({
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-u`,
          threadId,
          role: 'user',
          parts: [{ type: 'text', text: lastUserText }],
        })
        .onConflictDoNothing();
      await db
        .update(aiThreads)
        .set({ updatedAt: new Date() })
        .where(eq(aiThreads.id, threadId));
    } catch (err) {
      console.warn('[ai/chat] persist user message warning:', err);
    }
  }

  const resolved = resolveAiProvider(requestedModelId);
  const activeMemories = await loadActiveMemoriesForContext(session.user.id);
  const runId = generateRunId();
  const startedAtMs = Date.now();
  const initialMode: 'remote-llm' | 'local-playbook' =
    resolved.mode !== 'local-db-fallback' && resolved.candidates.length > 0
      ? 'remote-llm'
      : 'local-playbook';

  const planned = buildAgentPlan({
    runId,
    query: lastUserText || '全线进度情况',
    scenario,
    engineMode: initialMode,
    memoryCount: activeMemories.length,
    pageContext,
  });

  if (!continuation) {
    await createAgentRunRecord({
      runId,
      threadId,
      userId: session.user.id,
      userName: session.user.name || session.user.email,
      scenario,
      engineMode: initialMode,
      modelId: resolved.activeModelId,
      goal: lastUserText || '全线进度情况',
      planSteps: planned.planCard.steps,
      specialists: planned.planCard.specialists.map((s) => s.id),
      pageContext,
    });
  }

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      let succeeded = false;
      const failedModels: string[] = [];

      if (resolved.mode !== 'local-db-fallback' && resolved.candidates.length > 0) {
        for (const candidate of resolved.candidates) {
          let emittedAnyOutput = false;
          let candidateFailed = false;
          let usedModelId = candidate.id;
          const observedToolSteps: Array<{
            stepNo: number;
            specialist: string;
            title: string;
            toolName: string;
            riskLevel: RiskLevel;
            status: 'done' | 'awaiting_approval';
            inputSummary: Record<string, unknown>;
            outputSummary: Record<string, unknown>;
            durationMs: number;
          }> = [];
          const abort = new AbortController();
          const timer = setTimeout(() => abort.abort(), 40_000);

          try {
            const agent = createJiheiAgent({
              model: candidate.model,
              session,
              scenario,
              activeSectionId,
              specialistId: planned.primarySpecialist,
              secondarySpecialists: planned.secondarySpecialists,
              pageContext,
              activeMemories,
              planCard: planned.planCard,
              runId,
              threadId,
            });

            const agentStream = await createAgentUIStream({
              agent,
              uiMessages: messages,
              originalMessages: messages as never,
              abortSignal: abort.signal,
              options: { scenario, activeSectionId },
              onError: (error) => {
                const msg = error instanceof Error ? error.message : String(error);
                console.warn(`[ai/chat] model ${candidate.id} stream error:`, msg);
                candidateFailed = true;
                return msg;
              },
              onFinish: async ({ responseMessage }) => {
                if (threadId && !candidateFailed && responseMessage.parts.length > 0) {
                  const prefixPlanPart = !continuation
                    ? [
                        {
                          type: 'tool-agentPlan',
                          toolCallId: `plan-${runId}`,
                          state: 'output-available',
                          input: { goal: planned.planCard.goal },
                          output: {
                            ...planned.planCard,
                            engineMode: 'remote-llm',
                            steps: planned.planCard.steps.map((s) => ({
                              ...s,
                              status: s.riskLevel === 'L0' ? 'done' : 'awaiting_approval',
                            })),
                          },
                        },
                      ]
                    : [];
                  await persistAssistantMessage(threadId, [
                    ...prefixPlanPart,
                    ...(responseMessage.parts as unknown as Array<Record<string, unknown>>),
                  ]);
                }
              },
            });

            const bufferedPreStart: unknown[] = [];

            for await (const chunk of agentStream) {
              const c = chunk as Record<string, unknown>;
              const cType = String(c.type ?? '');
              if (cType === 'error') {
                candidateFailed = true;
                if (!emittedAnyOutput) {
                  break;
                }
                continue;
              }

              if (cType === 'tool-output-available') {
                const tName = String(c.toolName ?? 'tool');
                const risk = inferToolRisk(tName, c.output);
                const awaiting =
                  tName === 'draftBusinessAction' || tName === 'requestDeviceControlPending';
                observedToolSteps.push({
                  stepNo: observedToolSteps.length + 1,
                  specialist: planned.primarySpecialist,
                  title: `调用工具 ${tName}`,
                  toolName: tName,
                  riskLevel: risk,
                  status: awaiting ? 'awaiting_approval' : 'done',
                  inputSummary: {},
                  outputSummary: {
                    cardType:
                      c.output && typeof c.output === 'object'
                        ? (c.output as Record<string, unknown>).cardType ?? null
                        : null,
                  },
                  durationMs: Math.max(10, Date.now() - startedAtMs),
                });
              }

              if (
                cType === 'text-delta' ||
                cType === 'tool-input-available' ||
                cType === 'tool-output-available' ||
                cType === 'tool-approval-request'
              ) {
                if (!emittedAnyOutput) {
                  emittedAnyOutput = true;
                  if (!continuation) {
                    const planCallId = `plan-${runId}`;
                    writer.write({
                      type: 'tool-input-available',
                      toolCallId: planCallId,
                      toolName: 'agentPlan',
                      input: { goal: planned.planCard.goal },
                    });
                    writer.write({
                      type: 'tool-output-available',
                      toolCallId: planCallId,
                      output: {
                        ...planned.planCard,
                        engineMode: 'remote-llm',
                      },
                    });
                  }
                  if (failedModels.length > 0) {
                    const switchTextId = `txt-switch-${Date.now()}`;
                    writer.write({ type: 'text-start', id: switchTextId });
                    writer.write({
                      type: 'text-delta',
                      id: switchTextId,
                      delta: `（已自动切换至备用模型 ${candidate.id}）\n\n`,
                    });
                    writer.write({ type: 'text-end', id: switchTextId });
                  }
                  for (const prev of bufferedPreStart) {
                    writer.write(prev as never);
                  }
                  bufferedPreStart.length = 0;
                }
                writer.write(chunk as never);
              } else if (!emittedAnyOutput) {
                bufferedPreStart.push(chunk);
              } else {
                writer.write(chunk as never);
              }
            }

            if (!candidateFailed && emittedAnyOutput) {
              succeeded = true;
              usedModelId = candidate.id;
              if (!continuation) {
                await recordAgentRunSteps(runId, observedToolSteps);
                const awaiting = observedToolSteps.some((s) => s.status === 'awaiting_approval');
                const completedSteps: AgentPlanStep[] = planned.planCard.steps.map((s) => ({
                  ...s,
                  status: awaiting && s.riskLevel !== 'L0' ? 'awaiting_approval' : 'done',
                }));
                await finalizeAgentRunRecord({
                  runId,
                  engineMode: 'remote-llm',
                  modelId: usedModelId,
                  status: awaiting ? 'awaiting_approval' : 'completed',
                  planSteps: completedSteps,
                  durationMs: Date.now() - startedAtMs,
                });
              }
              break;
            }

            failedModels.push(candidate.id);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            console.warn(`[ai/chat] model ${candidate.id} failed before output:`, msg);
            failedModels.push(candidate.id);
            if (emittedAnyOutput) {
              succeeded = true;
              break;
            }
          } finally {
            clearTimeout(timer);
          }
        }
      }

      if (!succeeded) {
        const localStartMs = Date.now();
        const localResult = await runLocalBusinessEngine({
          query: lastUserText || '全线进度情况',
          scenario,
          activeSectionId,
          pageContext,
          runId,
          threadId,
          session,
          planCard: planned.planCard,
        });
        const localDurationMs = Date.now() - localStartMs;

        const prefixNote =
          failedModels.length > 0
            ? `（远端大模型当前不可用或额度受限，已自动切换至本地 PostgreSQL 智能体多步剧本引擎）\n\n`
            : '';
        const fullText = prefixNote + localResult.text;

        const finalizedPlanSteps: AgentPlanStep[] =
          localResult.executedSteps ??
          localResult.toolCalls.map((tc, idx) => {
            const risk = inferToolRisk(tc.toolName, tc.output);
            const awaiting =
              tc.toolName === 'draftBusinessAction' || tc.toolName === 'requestDeviceControlPending';
            return {
              stepNo: idx + 1,
              title:
                tc.toolName === 'searchKnowledgeBase'
                  ? '检索工程规范与应急预案条文（RAG）'
                  : tc.toolName === 'draftBusinessAction'
                    ? '生成可编辑业务闭环确认草稿'
                    : tc.toolName === 'requestDeviceControlPending'
                      ? '生成高危设备人工确认门禁'
                      : tc.toolName === 'queryObjectPanorama'
                        ? '跨模块 6 维工程台账全景穿透'
                        : tc.toolName === 'analyzeSpecialTopic'
                          ? '工程专项深度归因诊断'
                          : tc.toolName === 'aggregateSmartAlerts'
                            ? '全线多域智能预警聚合'
                            : tc.toolName === 'composeExhibitionTour'
                              ? '编排展厅多幕解说与三维视角'
                              : tc.toolName === 'saveAgentMemory'
                                ? '持久化项目/个人长期记忆'
                                : `调用业务工具 ${tc.toolName}`,
              specialist: planned.primarySpecialist,
              specialistLabel: planned.planCard.primarySpecialistLabel,
              toolName: tc.toolName,
              riskLevel: risk,
              status: awaiting ? 'awaiting_approval' : 'done',
              durationMs: Math.max(8, Math.round(localDurationMs / Math.max(1, localResult.toolCalls.length))),
            };
          });

        const finalizedPlanCard: AgentPlanCard = {
          ...planned.planCard,
          engineMode: 'local-playbook',
          steps: finalizedPlanSteps,
        };

        const persistedParts: Array<Record<string, unknown>> = [];

        // Emit AgentPlanCard first for transparent multi-step visibility
        const planCallId = `local-plan-${Date.now()}`;
        writer.write({
          type: 'tool-input-available',
          toolCallId: planCallId,
          toolName: 'agentPlan',
          input: { goal: finalizedPlanCard.goal, runId },
        });
        writer.write({
          type: 'tool-output-available',
          toolCallId: planCallId,
          output: finalizedPlanCard,
        });
        persistedParts.push({
          type: 'tool-agentPlan',
          toolCallId: planCallId,
          state: 'output-available',
          input: { goal: finalizedPlanCard.goal, runId },
          output: finalizedPlanCard,
        });

        for (let i = 0; i < localResult.toolCalls.length; i++) {
          const tc = localResult.toolCalls[i];
          const toolCallId = `local-tc-${Date.now()}-${i}`;
          writer.write({
            type: 'tool-input-available',
            toolCallId,
            toolName: tc.toolName,
            input: tc.input,
          });
          writer.write({
            type: 'tool-output-available',
            toolCallId,
            output: tc.output,
          });
          persistedParts.push({
            type: `tool-${tc.toolName}`,
            toolCallId,
            state: 'output-available',
            input: tc.input,
            output: tc.output,
          });
        }

        const textId = `txt-local-${Date.now()}`;
        writer.write({ type: 'text-start', id: textId });
        const chunks = fullText.match(/.{1,18}/gs) ?? [fullText];
        for (const ch of chunks) {
          writer.write({ type: 'text-delta', id: textId, delta: ch });
          await new Promise((r) => setTimeout(r, 6));
        }
        writer.write({ type: 'text-end', id: textId });

        persistedParts.push({ type: 'text', text: fullText });
        await persistAssistantMessage(threadId, persistedParts);

        if (!continuation) {
          await recordAgentRunSteps(
            runId,
            localResult.toolCalls.map((tc, idx) => {
              const risk = inferToolRisk(tc.toolName, tc.output);
              const awaiting =
                tc.toolName === 'draftBusinessAction' || tc.toolName === 'requestDeviceControlPending';
              return {
                stepNo: idx + 1,
                specialist: finalizedPlanSteps[idx]?.specialist ?? planned.primarySpecialist,
                title: finalizedPlanSteps[idx]?.title ?? `执行工具 ${tc.toolName}`,
                toolName: tc.toolName,
                riskLevel: risk,
                status: awaiting ? 'awaiting_approval' : 'done',
                inputSummary: tc.input,
                outputSummary: {
                  cardType:
                    tc.output && typeof tc.output === 'object'
                      ? (tc.output as Record<string, unknown>).cardType ?? null
                      : null,
                },
                durationMs: finalizedPlanSteps[idx]?.durationMs ?? 12,
              };
            })
          );
          await finalizeAgentRunRecord({
            runId,
            engineMode: 'local-playbook',
            modelId: 'local-db',
            status: localResult.awaitingApproval ? 'awaiting_approval' : 'completed',
            planSteps: finalizedPlanSteps,
            durationMs: Date.now() - startedAtMs,
          });
        }
      }
    },
  });

  return createUIMessageStreamResponse({ stream });
}
