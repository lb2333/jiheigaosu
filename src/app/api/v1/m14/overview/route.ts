import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { blacksoilIssues, blacksoilParcels } from '@/db/schema/domains/m14';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import { requireSession } from '../_utils';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = req.nextUrl;
  const rawSection = (searchParams.get('sectionId') ?? 'sec2').trim();
  const sectionId = rawSection === '' ? 'sec2' : rawSection;
  const month = (searchParams.get('month') ?? '2026-11').trim();
  const unit = (searchParams.get('unit') ?? 'all').trim();
  const scope = (searchParams.get('scope') ?? 'all').trim();

  const allParcels =
    sectionId && sectionId !== 'all'
      ? await db
          .select()
          .from(blacksoilParcels)
          .where(eq(blacksoilParcels.sectionId, sectionId))
          .orderBy(asc(blacksoilParcels.sortOrder))
      : await db
          .select()
          .from(blacksoilParcels)
          .orderBy(asc(blacksoilParcels.sortOrder));

  const allIssues =
    sectionId && sectionId !== 'all'
      ? await db
          .select()
          .from(blacksoilIssues)
          .where(eq(blacksoilIssues.sectionId, sectionId))
          .orderBy(asc(blacksoilIssues.sortOrder))
      : await db
          .select()
          .from(blacksoilIssues)
          .orderBy(asc(blacksoilIssues.sortOrder));

  const unitSet = new Set<string>();
  allParcels.forEach((p) => unitSet.add(p.responsibleUnit));
  allIssues.forEach((i) => unitSet.add(i.responsibleUnit));

  const filteredParcels = allParcels.filter((p) => {
    if (unit !== 'all' && p.responsibleUnit !== unit) return false;
    if (scope === 'intersect' && p.intersectAreaHa <= 0) return false;
    if (scope === 'avoid' && p.intersectAreaHa > 0) return false;
    return true;
  });

  const parcelIds = new Set(filteredParcels.map((p) => p.id));

  const filteredIssues = allIssues.filter((i) => {
    if (month !== 'all' && i.statMonth !== month) return false;
    if (unit !== 'all' && i.responsibleUnit !== unit) return false;
    if (scope !== 'all' && !parcelIds.has(i.parcelId)) return false;
    return true;
  });

  const confirmedIssues = filteredIssues.filter((i) => i.kind === 'confirmed');
  const clueIssues = filteredIssues.filter((i) => i.kind === 'clue');
  const overdueIssues = confirmedIssues.filter((i) => i.isOverdue && i.status !== '已销项');

  const pendingRectify = confirmedIssues.filter((i) => i.status === '待整改').length;
  const rectifying = confirmedIssues.filter((i) => i.status === '整改中').length;
  const pendingReview = confirmedIssues.filter((i) => i.status === '待复核').length;
  const closed = confirmedIssues.filter((i) => i.status === '已销项').length;
  const confirmedCount = confirmedIssues.length;
  const closureRatePct = confirmedCount > 0 ? Math.round((closed / confirmedCount) * 100) : 0;

  const totalAreaHa =
    Math.round(filteredParcels.reduce((sum, p) => sum + p.areaHa, 0) * 10) / 10;
  const intersectAreaHa =
    Math.round(filteredParcels.reduce((sum, p) => sum + p.intersectAreaHa, 0) * 10) / 10;

  let stripPlan = 0;
  let stripDone = 0;
  let backfillPlan = 0;
  let backfillDone = 0;

  for (const p of filteredParcels) {
    for (const m of p.measureProgress ?? []) {
      if (m.measure === '表土剥离') {
        stripPlan += m.planAmount;
        stripDone += m.doneAmount;
      } else if (m.measure === '表土回复') {
        backfillPlan += m.planAmount;
        backfillDone += m.doneAmount;
      }
    }
  }

  const stripPct = stripPlan > 0 ? Math.round((stripDone / stripPlan) * 1000) / 10 : 0;
  const backfillPct = backfillPlan > 0 ? Math.round((backfillDone / backfillPlan) * 1000) / 10 : 0;

  const secMeta = STATIC_WORK_SECTIONS.find((s) => s.id === sectionId);
  const sectionLabel = sectionId === 'all' ? '全线一至六工区' : secMeta?.name ?? '二工区';

  const serializeIssue = (row: (typeof allIssues)[number]) => ({
    ...row,
    updatedAt: row.updatedAt.toISOString(),
  });

  return NextResponse.json({
    filters: {
      sectionId,
      sectionLabel,
      month,
      unit,
      scope,
    },
    kpis: {
      parcelCount: filteredParcels.length,
      totalAreaHa,
      intersectAreaHa,
      confirmedCount,
      closureRatePct,
    },
    areaDistribution: filteredParcels.map((p) => ({
      id: p.id,
      name: p.name,
      areaHa: p.areaHa,
      intersectAreaHa: p.intersectAreaHa,
    })),
    closureStats: {
      confirmedCount,
      pendingRectify,
      rectifying,
      pendingReview,
      closed,
      clueCount: clueIssues.length,
      overdueCount: overdueIssues.length,
    },
    workload: {
      stripDone,
      stripPlan,
      stripPct,
      backfillDone,
      backfillPlan,
      backfillPct,
      updatedLabel: '2026-11-25 10:00',
    },
    confirmedIssues: confirmedIssues.map(serializeIssue),
    overdueIssues: overdueIssues.map(serializeIssue),
    units: Array.from(unitSet),
  });
}
