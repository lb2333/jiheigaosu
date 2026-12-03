import { NextRequest, NextResponse } from 'next/server';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { aiAgentRuns, aiAgentRunSteps } from '@/db/schema';
import { requireSession } from '@/lib/api/auth-guard';

export async function GET(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '25');
  const limit = Math.min(Math.max(limitParam || 25, 1), 60);
  const isAdmin = session.user.role === 'admin' || session.user.role === 'supervisor';

  const runs = isAdmin
    ? await db.select().from(aiAgentRuns).orderBy(desc(aiAgentRuns.startedAt)).limit(limit)
    : await db
        .select()
        .from(aiAgentRuns)
        .where(eq(aiAgentRuns.userId, session.user.id))
        .orderBy(desc(aiAgentRuns.startedAt))
        .limit(limit);

  const runIds = runs.map((r) => r.id);
  const steps = runIds.length
    ? await db
        .select()
        .from(aiAgentRunSteps)
        .where(inArray(aiAgentRunSteps.runId, runIds))
        .orderBy(asc(aiAgentRunSteps.stepNo))
    : [];

  const stepsByRun: Record<string, typeof steps> = {};
  for (const st of steps) {
    if (!stepsByRun[st.runId]) stepsByRun[st.runId] = [];
    stepsByRun[st.runId].push(st);
  }

  const totalRuns = runs.length;
  const remoteRuns = runs.filter((r) => r.engineMode === 'remote-llm').length;
  const localRuns = runs.filter((r) => r.engineMode === 'local-playbook').length;
  const awaitingApproval = runs.filter((r) => r.status === 'awaiting_approval').length;
  const avgDurationMs =
    totalRuns > 0
      ? Math.round(runs.reduce((acc, r) => acc + (r.durationMs || 0), 0) / totalRuns)
      : 0;

  return NextResponse.json({
    stats: {
      totalRuns,
      remoteRuns,
      localRuns,
      awaitingApproval,
      avgDurationMs,
    },
    runs: runs.map((r) => ({
      ...r,
      steps: stepsByRun[r.id] ?? [],
    })),
  });
}
