import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { aiPatrolReports } from '@/db/schema';
import { requireWriteSession } from '@/lib/api/auth-guard';
import { markRunActionCompleted } from '@/lib/ai/orchestrator/run-tracker';
import {
  executeRealBusinessAction,
  realActionExecuteSchema,
} from '@/lib/ai/tools/real-actions';

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireWriteSession(
    '权限不足：仅管理员、工程师或监理可确认执行智能体业务写库或设备控制动作'
  );
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const parsed = realActionExecuteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: '动作执行参数无效', detail: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const result = await executeRealBusinessAction(data, session);

  if (data.runId) {
    await markRunActionCompleted({
      runId: data.runId,
      actionType: data.actionType,
      approved: data.approved,
      recordId: result.recordId,
    });
  }

  // If triggered from a proactive patrol report suggestion, mark that suggestion adopted
  if (data.approved && data.patrolReportId && data.patrolSuggestionId) {
    try {
      const rows = await db
        .select()
        .from(aiPatrolReports)
        .where(eq(aiPatrolReports.id, data.patrolReportId))
        .limit(1);
      const report = rows[0];
      if (report) {
        const updatedSuggestions = (report.suggestedActions ?? []).map((s) =>
          s.id === data.patrolSuggestionId
            ? { ...s, adopted: true, adoptedRecordId: result.recordId }
            : s
        );
        await db
          .update(aiPatrolReports)
          .set({ suggestedActions: updatedSuggestions, unread: false })
          .where(eq(aiPatrolReports.id, data.patrolReportId));
      }
    } catch (err) {
      console.warn('[ai/actions/execute] mark patrol suggestion adopted warning:', err);
    }
  }

  return NextResponse.json({
    cancelled: !data.approved,
    result,
  });
}
