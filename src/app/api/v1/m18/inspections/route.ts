import { NextRequest, NextResponse } from 'next/server';
import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { envInspectionIssues } from '@/db/schema/domains/m18';
import { PRIVATE_CACHE_HEADERS } from '@/lib/api/auth-guard';
import { formatNowTimeLabel, logM18Audit, requireSession, requireWriteSession } from '../_utils';

const SECTION_NAME_BY_ID: Record<string, string> = {
  sec1: '一工区',
  sec2: '二工区',
  sec3: '三工区',
  sec4: '四工区',
  sec5: '五工区',
  sec6: '六工区',
};

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const sectionId = sp.get('sectionId')?.trim() || '';
  const status = sp.get('status')?.trim() || '';
  const checkDate = sp.get('checkDate')?.trim() || '';
  const keyword = sp.get('q')?.trim().toLowerCase() || '';

  const allIssues = await db
    .select()
    .from(envInspectionIssues)
    .orderBy(asc(envInspectionIssues.sortOrder), asc(envInspectionIssues.id));

  const issues = allIssues.filter((item) => {
    if (sectionId && sectionId !== 'all' && item.sectionId !== sectionId) return false;
    if (status && status !== 'all' && item.status !== status) return false;
    if (checkDate && item.checkDate !== checkDate) return false;
    if (keyword) {
      const hay = `${item.id} ${item.title} ${item.facilityName} ${item.stake} ${item.sectionName}`.toLowerCase();
      if (!hay.includes(keyword)) return false;
    }
    return true;
  });

  return NextResponse.json(
    {
      kpis: {
        total: allIssues.length,
        pendingCheck: allIssues.filter((i) => i.status === '待核查').length,
        checking: allIssues.filter((i) => i.status === '核查中').length,
        pendingReview: allIssues.filter((i) => i.status === '待复查').length,
        archived: allIssues.filter((i) => i.status === '已归档').length,
      },
      issues,
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse) return errorResponse;

  const body = (await req.json()) as {
    title: string;
    sectionId: string;
    facilityName: string;
    stake: string;
    sourceSummary?: string;
    findingDesc: string;
    rectifyRequire: string;
    responsibleUnit: string;
    deadline?: string;
  };

  if (!body.title?.trim() || !body.sectionId?.trim()) {
    return NextResponse.json({ error: '请填写核查事项名称并选择工区' }, { status: 400 });
  }

  const all = await db.select().from(envInspectionIssues);
  const nextId = `HC-20261125-${String(all.length + 1).padStart(3, '0')}`;
  const nowHm = formatNowTimeLabel();
  const actor = session.user.name || '巡查员';
  const sectionName = SECTION_NAME_BY_ID[body.sectionId] || '二工区';

  const [created] = await db
    .insert(envInspectionIssues)
    .values({
      id: nextId,
      title: body.title.trim(),
      sectionId: body.sectionId,
      sectionName,
      stationName: '现场专项巡查',
      facilityName: body.facilityName?.trim() || `${sectionName}重点点位`,
      stake: body.stake?.trim() || 'K32+450',
      sourceSummary: body.sourceSummary?.trim() || '施工现场巡查',
      status: '待核查',
      checkDate: '2026-11-25',
      updatedShort: `${nowHm} 更新`,
      metricVal: '人工发起',
      thresholdVal: '25 mm / 1h',
      dayTotalVal: '--',
      triggerTime: nowHm,
      findingDesc: body.findingDesc?.trim() || '待现场巡查员核实现场排水与防护情况。',
      rectifyRequire: body.rectifyRequire?.trim() || '按规范清理疏通并反馈同位置前后影像。',
      responsibleUnit: body.responsibleUnit?.trim() || `${sectionName}施工单位`,
      deadline: body.deadline?.trim() || '11-25 18:00',
      timeline: [
        {
          time: nowHm,
          title: '发起环境核查任务',
          actor,
          note: `${sectionName} · ${body.facilityName?.trim() || '沿线工点'}`,
          tone: 'info',
        },
      ],
      sortOrder: all.length + 1,
    })
    .returning();

  await logM18Audit({
    req,
    userId: session.user.id,
    userName: actor,
    action: 'CREATE_INSPECTION',
    target: nextId,
    detail: { sectionId: body.sectionId, title: created.title },
  });

  return NextResponse.json({ issue: created }, { status: 201 });
}
