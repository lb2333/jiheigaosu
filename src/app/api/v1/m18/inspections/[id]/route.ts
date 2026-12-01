import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { envInspectionIssues, type EnvInspectionStatus, type EnvTimelineStep } from '@/db/schema/domains/m18';
import { formatNowTimeLabel, logM18Audit, requireWriteSession } from '../../_utils';

const STATUS_ACTIONS: Record<
  string,
  { nextStatus: EnvInspectionStatus; stepTitle: string; tone: 'info' | 'warn' | 'ok'; defaultNote: string }
> = {
  start_check: {
    nextStatus: '核查中',
    stepTitle: '巡查员已到场核查',
    tone: 'info',
    defaultNote: '正在核查现场积水与排水口状况',
  },
  submit_rectify: {
    nextStatus: '待复查',
    stepTitle: '已提交整改反馈',
    tone: 'info',
    defaultNote: '施工单位反馈排水口已疏通并上传整改后影像',
  },
  approve_close: {
    nextStatus: '已归档',
    stepTitle: '复查销项并归档',
    tone: 'ok',
    defaultNote: '安全管理复查确认闭环，准予销项归档',
  },
  return_rectify: {
    nextStatus: '核查中',
    stepTitle: '退回继续整改',
    tone: 'warn',
    defaultNote: '复查未完全达标，退回现场二次清理并补充影像',
  },
};

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = (await req.json()) as {
    action: 'start_check' | 'submit_rectify' | 'approve_close' | 'return_rectify';
    note?: string;
  };

  const rule = STATUS_ACTIONS[body.action];
  if (!rule) {
    return NextResponse.json({ error: '不支持的核查流转操作' }, { status: 400 });
  }

  const rows = await db
    .select()
    .from(envInspectionIssues)
    .where(eq(envInspectionIssues.id, id))
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.json({ error: `未找到核查事项 ${id}` }, { status: 404 });
  }

  const cur = rows[0];
  const nowHm = formatNowTimeLabel();
  const actor = session.user.name || '安全管理员';
  const nextTimeline: EnvTimelineStep[] = [
    ...cur.timeline.filter((step) => step.time !== '待办理'),
    {
      time: nowHm,
      title: rule.stepTitle,
      actor,
      note: body.note?.trim() || rule.defaultNote,
      tone: rule.tone,
    },
  ];

  if (rule.nextStatus === '待复查') {
    nextTimeline.push({
      time: '待办理',
      title: '待复查',
      actor: '安全管理复查岗',
      note: '由安全管理复查，办理销项或退回整改',
      tone: 'warn',
    });
  }

  const [updated] = await db
    .update(envInspectionIssues)
    .set({
      status: rule.nextStatus,
      updatedShort: `${nowHm} 更新`,
      timeline: nextTimeline,
      updatedAt: new Date(),
    })
    .where(eq(envInspectionIssues.id, id))
    .returning();

  await logM18Audit({
    req,
    userId: session.user.id,
    userName: actor,
    action: `INSPECTION_${body.action.toUpperCase()}`,
    target: id,
    detail: { nextStatus: rule.nextStatus },
  });

  return NextResponse.json({ issue: updated });
}
