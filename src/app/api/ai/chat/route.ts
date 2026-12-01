import {
  createAgentUIStream,
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage,
} from 'ai';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { aiMessages, aiThreads } from '@/db/schema';
import { requireSession } from '@/lib/api/auth-guard';
import { createJiheiAgent } from '@/lib/ai/agent';
import { runLocalBusinessEngine } from '@/lib/ai/local-engine';
import { resolveAiProvider } from '@/lib/ai/provider';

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

async function persistAssistantMessage(threadId: string | undefined, parts: Array<Record<string, unknown>>) {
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

export async function POST(req: Request) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const body = (await req.json()) as {
    messages?: UIMessage[];
    scenario?: string;
    threadId?: string;
    modelId?: string;
    activeSectionId?: string;
  };

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const scenario = body.scenario ?? 'analysis';
  const threadId = body.threadId?.trim() || undefined;
  const requestedModelId = body.modelId?.trim() || undefined;
  const activeSectionId = body.activeSectionId?.trim() || 'all';
  const lastUserText = extractLastUserText(messages);

  // Only persist newly submitted user turns (avoid duplicate writes on tool-approval continuation)
  if (threadId && lastUserText && !isContinuationTurn(messages)) {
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

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      let succeeded = false;
      const failedModels: string[] = [];

      if (resolved.mode !== 'local-db-fallback' && resolved.candidates.length > 0) {
        for (const candidate of resolved.candidates) {
          let emittedAnyOutput = false;
          let candidateFailed = false;
          let persistedFromCallback = false;
          const abort = new AbortController();
          const timer = setTimeout(() => abort.abort(), 35_000);

          try {
            const agent = createJiheiAgent({
              model: candidate.model,
              session,
              scenario,
              activeSectionId,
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
                  persistedFromCallback = true;
                  await persistAssistantMessage(
                    threadId,
                    responseMessage.parts as unknown as Array<Record<string, unknown>>
                  );
                }
              },
            });

            const bufferedPreStart: unknown[] = [];

            for await (const chunk of agentStream) {
              const c = chunk as { type: string };
              if (c.type === 'error') {
                candidateFailed = true;
                if (!emittedAnyOutput) {
                  break;
                }
                continue;
              }

              if (
                c.type === 'text-delta' ||
                c.type === 'tool-input-available' ||
                c.type === 'tool-output-available' ||
                c.type === 'tool-approval-request'
              ) {
                if (!emittedAnyOutput) {
                  emittedAnyOutput = true;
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
              if (!persistedFromCallback) {
                // onFinish handles persistence when parts are finalized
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
        const localResult = await runLocalBusinessEngine({
          query: lastUserText || '全线进度情况',
          scenario,
          activeSectionId,
        });

        const prefixNote =
          failedModels.length > 0
            ? `（远端大模型当前不可用或额度受限，已自动切换至本地 PostgreSQL 全业务查库引擎）\n\n`
            : '';
        const fullText = prefixNote + localResult.text;

        const persistedParts: Array<Record<string, unknown>> = [];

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
          await new Promise((r) => setTimeout(r, 8));
        }
        writer.write({ type: 'text-end', id: textId });

        persistedParts.push({ type: 'text', text: fullText });
        await persistAssistantMessage(threadId, persistedParts);
      }
    },
  });

  return createUIMessageStreamResponse({ stream });
}
