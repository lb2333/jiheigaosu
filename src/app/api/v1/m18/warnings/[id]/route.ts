import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  envInspectionIssues,
  envWeatherWarnings,
  type EnvTimelineStep,
} from '@/db/schema/domains/m18';
import { formatNowTimeLabel, logM18Audit, requireWriteSession } from '../../_utils';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = (await req.json()) as {
    action: 'dispatch_inspection' | 'resolve' | 'reopen';
    note?: string;
    sectionId?: string;
    sectionName?: string;
  };

  const rows = await db
    .select()
    .from(envWeatherWarnings)
    .where(eq(envWeatherWarnings.id, id))
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.json({ error: `未找到预警 ${id}` }, { status: 404 });
  }

  const warning = rows[0];
  const nowHm = formatNowTimeLabel();
  const actor = session.user.name || '安全管理员';
  const nextTimeline: EnvTimelineStep[] = [...warning.timeline];

  if (body.action === 'dispatch_inspection') {
    let inspectionId = warning.linkedInspectionId;
    if (!inspectionId) {
      const existing = await db
        .select()
        .from(envInspectionIssues)
        .orderBy(asc(envInspectionIssues.sortOrder));
      inspectionId = `HC-20261125-${String(existing.length + 1).padStart(3, '0')}`;
      const targetSecId = body.sectionId || warning.sectionIds[0] || 'sec2';
      const targetSecName = body.sectionName || warning.sectionLabel;
      await db.insert(envInspectionIssues).values({
        id: inspectionId,
        title: `${warning.facilityLabel}专项核查`,
        sectionId: targetSecId,
        sectionName: targetSecName,
        stationName: warning.stationName || warning.sourceType,
        facilityName: warning.facilityLabel,
        stake: warning.stake || 'K32+450',
        sourceSummary: warning.sourceType.includes('阈值') ? '降雨实测超限' : '气象预警关联',
        status: '待核查',
        checkDate: warning.statDate,
        updatedShort: `${nowHm} 更新`,
        metricVal: warning.triggerVal,
        thresholdVal: warning.thresholdVal,
        dayTotalVal: warning.extraVal,
        triggerTime: warning.publishedAt,
        findingDesc: body.note?.trim() || `${warning.title}触发自动派发，请现场核查排水与临时防护设施。`,
        rectifyRequire: '核查重点部位运行状态并上传现场影像记录。',
        responsibleUnit: `${targetSecName}现场管理组`,
        deadline: '11-25 18:00',
        warningId: warning.id,
        timeline: [
          {
            time: nowHm,
            title: '由预警中心派发核查',
            actor,
            note: `关联预警 ${warning.id}：${warning.title}`,
            tone: 'warn',
          },
        ],
        sortOrder: existing.length + 1,
      });
    }

    nextTimeline.push({
      time: nowHm,
      title: '已派发核查核验任务',
      actor,
      note: `关联核查工单 ${inspectionId}`,
      tone: 'info',
    });

    const [updated] = await db
      .update(envWeatherWarnings)
      .set({
        linkedInspectionId: inspectionId,
        timeline: nextTimeline,
        updatedAt: new Date(),
      })
      .where(eq(envWeatherWarnings.id, id))
      .returning();

    await logM18Audit({
      req,
      userId: session.user.id,
      userName: actor,
      action: 'DISPATCH_WARNING_INSPECTION',
      target: id,
      detail: { inspectionId },
    });

    return NextResponse.json({ warning: updated, inspectionId });
  }

  const nextStatus = body.action === 'resolve' ? '已解除' : '生效中';
  const nextLevel =
    body.action === 'resolve'
      ? '已解除'
      : warning.sourceType.includes('气象部门')
        ? '蓝色预警'
        : '提醒生效中';

  nextTimeline.push({
    time: nowHm,
    title: body.action === 'resolve' ? '确认风险受控并解除预警' : '重新激活预警监测',
    actor,
    note: body.note?.trim() || (body.action === 'resolve' ? '现场核查确认无异常风险' : '持续观测状态'),
    tone: body.action === 'resolve' ? 'ok' : 'warn',
  });

  const [updated] = await db
    .update(envWeatherWarnings)
    .set({
      status: nextStatus,
      levelLabel: nextLevel,
      clearanceNote:
        body.action === 'resolve'
          ? `${nowHm} 由 ${actor} 解除预警`
          : '尚未解除',
      timeline: nextTimeline,
      updatedAt: new Date(),
    })
    .where(eq(envWeatherWarnings.id, id))
    .returning();

  await logM18Audit({
    req,
    userId: session.user.id,
    userName: actor,
    action: body.action === 'resolve' ? 'RESOLVE_WARNING' : 'REOPEN_WARNING',
    target: id,
    detail: { nextStatus },
  });

  return NextResponse.json({ warning: updated });
}
