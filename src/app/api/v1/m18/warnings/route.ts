import { NextRequest, NextResponse } from 'next/server';
import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { envWeatherWarnings } from '@/db/schema/domains/m18';
import { PRIVATE_CACHE_HEADERS } from '@/lib/api/auth-guard';
import { requireSession } from '../_utils';

const ALL_SECTIONS = [
  { id: 'sec1', name: '一工区' },
  { id: 'sec2', name: '二工区' },
  { id: 'sec3', name: '三工区' },
  { id: 'sec4', name: '四工区' },
  { id: 'sec5', name: '五工区' },
  { id: 'sec6', name: '六工区' },
];

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const sectionId = sp.get('sectionId')?.trim() || '';
  const sourceType = sp.get('sourceType')?.trim() || '';
  const status = sp.get('status')?.trim() || '';

  const allWarnings = await db
    .select()
    .from(envWeatherWarnings)
    .orderBy(asc(envWeatherWarnings.sortOrder));

  const warnings = allWarnings.filter((w) => {
    if (sectionId && sectionId !== 'all' && !w.sectionIds.includes(sectionId)) return false;
    if (sourceType && sourceType !== 'all' && !w.sourceType.includes(sourceType)) return false;
    if (status && status !== 'all' && w.status !== status) return false;
    return true;
  });

  const activeList = allWarnings.filter((w) => w.status === '生效中');
  const thresholdWarnings = activeList.filter((w) => w.sourceType.includes('项目阈值'));
  const externalWarnings = activeList.filter((w) => w.sourceType.includes('气象部门'));
  const affectedSet = new Set(activeList.flatMap((w) => w.sectionIds));

  const sectionImpacts = ALL_SECTIONS.map((sec) => {
    const matchedActive = activeList.filter((w) => w.sectionIds.includes(sec.id));
    if (matchedActive.length === 0) {
      return {
        sectionId: sec.id,
        sectionName: sec.name,
        status: 'normal' as const,
        levelLabel: '无生效预警',
        summary: '沿线运行正常',
        warningId: null,
      };
    }
    const primary = matchedActive[0];
    const isThreshold = primary.sourceType.includes('项目阈值');
    return {
      sectionId: sec.id,
      sectionName: sec.name,
      status: isThreshold ? ('threshold' as const) : ('blue' as const),
      levelLabel: isThreshold ? '近1小时超限' : '蓝色预警',
      summary: isThreshold
        ? `${primary.facilityLabel} ${primary.triggerVal}`
        : `${primary.title} (${primary.triggerVal})`,
      warningId: primary.id,
    };
  });

  return NextResponse.json(
    {
      kpis: {
        activeTotal: activeList.length,
        thresholdCount: thresholdWarnings.length,
        externalCount: externalWarnings.length,
        affectedSectionCount: affectedSet.size,
      },
      warnings,
      allWarnings,
      sectionImpacts,
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}
