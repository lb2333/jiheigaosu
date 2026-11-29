import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { trafficPatrolIssues } from '@/db/schema/domains/m17';
import { formatNowTimeLabel, logM17Audit, requireWriteSession } from '../../_utils';

const patchPatrolSchema = z.object({
  status: z.enum(['待处置', '处置中', '待复核', '已办结']),
  note: z.string().trim().max(300).optional(),
  reviewResult: z.string().trim().max(300).optional(),
});

const STEP_TITLE: Record<'待处置' | '处置中' | '待复核' | '已办结', string> = {
  待处置: '发现并登记',
  处置中: '派发保通班组',
  待复核: '现场处置完成',
  已办结: '现场复核办结',
};

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse || !session) return errorResponse!;

  const { id } = await context.params;
  const patrolId = decodeURIComponent(id).trim();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体 JSON 格式无效' }, { status: 400 });
  }

  const parsed = patchPatrolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: '巡查处置状态参数无效', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select()
    .from(trafficPatrolIssues)
    .where(eq(trafficPatrolIssues.id, patrolId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: '保通巡查事项不存在' }, { status: 404 });
  }

  const nextStatus = parsed.data.status;
  const nowLabel = formatNowTimeLabel();
  const shortClock = nowLabel.slice(11);

  const nextTimeline = [
    ...(existing.timeline ?? []),
    {
      time: shortClock,
      title: STEP_TITLE[nextStatus],
      actor: session.user.name,
      note:
        parsed.data.note ||
        parsed.data.reviewResult ||
        `保通事项状态推进至「${nextStatus}」`,
      done: true,
    },
  ];

  const nextPhotos = (existing.photos ?? []).map((p) => {
    if (nextStatus === '待复核' && p.tabKey === 'disposal') {
      return { ...p, timestamp: `${nowLabel}:00`, caption: '处置留影 · 现场处置完成' };
    }
    if (nextStatus === '已办结' && p.tabKey === 'review') {
      return { ...p, timestamp: `${nowLabel}:00`, caption: '复核留影 · 通行带恢复正常' };
    }
    return p;
  });

  const [updated] = await db
    .update(trafficPatrolIssues)
    .set({
      status: nextStatus,
      reviewResult:
        nextStatus === '已办结'
          ? parsed.data.reviewResult ||
            `隔离设施已连续布设，通行车道内无遗留物。${shortClock} 解除现场待办。`
          : existing.reviewResult,
      photos: nextPhotos,
      timeline: nextTimeline,
      updatedAt: new Date(),
    })
    .where(eq(trafficPatrolIssues.id, patrolId))
    .returning();

  await logM17Audit({
    req,
    userId: session.user.id,
    userName: session.user.name,
    action: 'UPDATE_PATROL_ISSUE',
    target: `${updated.id} (${updated.stake})`,
    detail: { previousStatus: existing.status, nextStatus: updated.status },
  });

  return NextResponse.json({
    issue: {
      ...updated,
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}
