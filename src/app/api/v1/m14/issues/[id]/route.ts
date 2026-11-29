import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import {
  blacksoilIssues,
  type BlacksoilIssueKind,
  type BlacksoilIssueStatus,
} from '@/db/schema/domains/m14';
import { formatNowTimeLabel, logM14Audit, requireWriteSession } from '../../_utils';

const patchIssueSchema = z.object({
  status: z.enum(['待核查', '待整改', '整改中', '待复核', '已销项']),
  kind: z.enum(['confirmed', 'clue']).optional(),
  note: z.string().trim().max(300).optional(),
  reviewOpinion: z.string().trim().max(300).optional(),
});

const HANDLE_TAG_BY_STATUS: Record<BlacksoilIssueStatus, string> = {
  待核查: '待核查',
  待整改: '已派发',
  整改中: '整改中',
  待复核: '已交反馈',
  已销项: '复核通过',
};

const STEP_TITLE_BY_STATUS: Record<BlacksoilIssueStatus, string> = {
  待核查: '登记待核查线索',
  待整改: '确认立项并派发整改',
  整改中: '现场组织整改落实',
  待复核: '提交整改反馈待复核',
  已销项: '复核通过并销项',
};

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse || !session) return errorResponse!;

  const { id } = await context.params;
  const issueId = decodeURIComponent(id).trim();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体 JSON 格式无效' }, { status: 400 });
  }

  const parsed = patchIssueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: '核查整改状态参数无效', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select()
    .from(blacksoilIssues)
    .where(eq(blacksoilIssues.id, issueId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: '核查整改事项不存在' }, { status: 404 });
  }

  const nextStatus = parsed.data.status;
  const nextKind: BlacksoilIssueKind =
    parsed.data.kind ?? (nextStatus === '待核查' ? existing.kind : 'confirmed');

  const nowLabel = formatNowTimeLabel();
  const shortTime = nowLabel.slice(5);
  const shortDate = nowLabel.slice(5, 10);

  const nextTimeline = [
    ...(existing.timeline ?? []),
    {
      title: STEP_TITLE_BY_STATUS[nextStatus],
      time: shortTime,
      actor: session.user.name,
      note: parsed.data.note || parsed.data.reviewOpinion || `状态更新为「${nextStatus}」`,
      done: true,
    },
  ];

  const nextEvidences = [...(existing.evidences ?? [])];
  if (nextStatus === '已销项' && !nextEvidences.some((e) => e.stage === '复核记录')) {
    nextEvidences.push({
      stage: '复核记录',
      docCode: `FH-${existing.id.slice(-3)}-01`,
      uploader: session.user.name,
      capturedAt: shortTime,
      actionLabel: '查看记录 ›',
      summary: parsed.data.reviewOpinion || '现场复核情况与整改反馈一致，同意销项。',
    });
  }

  const [updated] = await db
    .update(blacksoilIssues)
    .set({
      kind: nextKind,
      status: nextStatus,
      isOverdue: nextStatus === '已销项' ? false : existing.isOverdue,
      handleTag: HANDLE_TAG_BY_STATUS[nextStatus],
      latestDate: shortDate,
      reviewDate: nextStatus === '已销项' ? nowLabel.slice(0, 10) : existing.reviewDate,
      reviewCode:
        nextStatus === '已销项'
          ? existing.reviewCode || `FH-${existing.id.slice(-3)}-01`
          : existing.reviewCode,
      reviewOpinion: parsed.data.reviewOpinion ?? existing.reviewOpinion,
      afterPhotoTime: nextStatus === '待复核' || nextStatus === '已销项' ? nowLabel : existing.afterPhotoTime,
      evidences: nextEvidences,
      timeline: nextTimeline,
      updatedAt: new Date(),
    })
    .where(eq(blacksoilIssues.id, issueId))
    .returning();

  await logM14Audit({
    req,
    userId: session.user.id,
    userName: session.user.name,
    action: 'UPDATE_BLACKSOIL_ISSUE',
    target: `${updated.id} (${updated.parcelId})`,
    detail: {
      previousStatus: existing.status,
      nextStatus: updated.status,
      note: parsed.data.note ?? '',
    },
  });

  return NextResponse.json({
    issue: {
      ...updated,
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}
