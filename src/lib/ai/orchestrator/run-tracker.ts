import { eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  aiAgentRuns,
  aiAgentRunSteps,
  type StoredAgentPlanStep,
  type StoredPageContext,
} from '@/db/schema';
import type { AgentPlanStep, RiskLevel } from '@/lib/ai/types';

export function generateRunId(): string {
  return `RUN-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function createAgentRunRecord(params: {
  runId: string;
  threadId?: string;
  userId: string;
  userName: string;
  scenario: string;
  engineMode: 'remote-llm' | 'local-playbook';
  modelId: string;
  goal: string;
  planSteps: AgentPlanStep[];
  specialists: string[];
  pageContext?: StoredPageContext | null;
}) {
  try {
    await db.insert(aiAgentRuns).values({
      id: params.runId,
      threadId: params.threadId ?? null,
      userId: params.userId,
      userName: params.userName,
      scenario: params.scenario,
      engineMode: params.engineMode,
      modelId: params.modelId,
      goal: params.goal.slice(0, 300),
      status: 'running',
      planSteps: params.planSteps as StoredAgentPlanStep[],
      specialists: params.specialists,
      pageContext: params.pageContext ?? null,
      durationMs: 0,
    });
  } catch (err) {
    console.warn('[ai/run-tracker] createAgentRunRecord warning:', err);
  }
}

export async function recordAgentRunSteps(
  runId: string,
  steps: Array<{
    stepNo: number;
    specialist: string;
    title: string;
    toolName: string;
    riskLevel: RiskLevel;
    status: 'pending' | 'running' | 'awaiting_approval' | 'done' | 'denied' | 'failed';
    inputSummary?: Record<string, unknown>;
    outputSummary?: Record<string, unknown>;
    durationMs?: number;
  }>
) {
  if (!steps.length) return;
  try {
    await db.insert(aiAgentRunSteps).values(
      steps.map((s) => ({
        id: `${runId}-S${s.stepNo}-${Math.random().toString(36).slice(2, 5)}`,
        runId,
        stepNo: s.stepNo,
        specialist: s.specialist,
        title: s.title.slice(0, 120),
        toolName: s.toolName,
        riskLevel: s.riskLevel,
        status: s.status,
        inputSummary: s.inputSummary ?? {},
        outputSummary: s.outputSummary ?? {},
        durationMs: s.durationMs ?? 0,
      }))
    );
  } catch (err) {
    console.warn('[ai/run-tracker] recordAgentRunSteps warning:', err);
  }
}

export async function finalizeAgentRunRecord(params: {
  runId: string;
  engineMode: 'remote-llm' | 'local-playbook';
  modelId: string;
  status: 'completed' | 'awaiting_approval' | 'failed' | 'cancelled';
  planSteps: AgentPlanStep[];
  durationMs: number;
}) {
  try {
    await db
      .update(aiAgentRuns)
      .set({
        engineMode: params.engineMode,
        modelId: params.modelId,
        status: params.status,
        planSteps: params.planSteps as StoredAgentPlanStep[],
        durationMs: Math.max(1, Math.round(params.durationMs)),
        finishedAt: new Date(),
      })
      .where(eq(aiAgentRuns.id, params.runId));
  } catch (err) {
    console.warn('[ai/run-tracker] finalizeAgentRunRecord warning:', err);
  }
}

export async function markRunActionCompleted(params: {
  runId: string;
  actionType: string;
  approved: boolean;
  recordId?: string;
}) {
  try {
    const rows = await db.select().from(aiAgentRuns).where(eq(aiAgentRuns.id, params.runId)).limit(1);
    const run = rows[0];
    if (!run) return;

    const updatedPlan = (run.planSteps ?? []).map((st) =>
      st.status === 'awaiting_approval'
        ? {
            ...st,
            status: (params.approved ? 'done' : 'denied') as StoredAgentPlanStep['status'],
            summary: params.approved
              ? `已人工确认并真实写库（${params.recordId ?? params.actionType}）`
              : '操作员已取消执行',
          }
        : st
    );

    const stillAwaiting = updatedPlan.some((st) => st.status === 'awaiting_approval');
    await db
      .update(aiAgentRuns)
      .set({
        status: stillAwaiting ? 'awaiting_approval' : 'completed',
        planSteps: updatedPlan,
        finishedAt: new Date(),
      })
      .where(eq(aiAgentRuns.id, params.runId));

    await db.insert(aiAgentRunSteps).values({
      id: `${params.runId}-ACT-${Date.now().toString(36)}`,
      runId: params.runId,
      stepNo: updatedPlan.length + 1,
      specialist: 'action_executor',
      title: params.approved ? `人工确认执行 ${params.actionType}` : `取消执行 ${params.actionType}`,
      toolName: params.actionType,
      riskLevel:
        params.actionType === 'dispatch_uav_task' ||
        params.actionType === 'propose_speed_strategy' ||
        params.actionType === 'trigger_camera_capture'
          ? 'L2'
          : 'L1',
      status: params.approved ? 'done' : 'denied',
      inputSummary: { actionType: params.actionType, approved: params.approved },
      outputSummary: { recordId: params.recordId ?? null },
      durationMs: 12,
    });
  } catch (err) {
    console.warn('[ai/run-tracker] markRunActionCompleted warning:', err);
  }
}
