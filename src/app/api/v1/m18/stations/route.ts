import { NextRequest, NextResponse } from 'next/server';
import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { envMonitoringStations, envWeatherWarnings } from '@/db/schema/domains/m18';
import { PRIVATE_CACHE_HEADERS } from '@/lib/api/auth-guard';
import { requireSession } from '../_utils';

const SECTION_ORDER = [
  { sectionId: 'sec1', sectionName: '一工区' },
  { sectionId: 'sec2', sectionName: '二工区' },
  { sectionId: 'sec3', sectionName: '三工区' },
  { sectionId: 'sec4', sectionName: '四工区' },
  { sectionId: 'sec5', sectionName: '五工区' },
  { sectionId: 'sec6', sectionName: '六工区' },
];

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const sectionId = sp.get('sectionId')?.trim() || '';
  const deviceType = sp.get('deviceType')?.trim() || '';
  const status = sp.get('status')?.trim() || '';

  const [allStations, activeWarnings] = await Promise.all([
    db.select().from(envMonitoringStations).orderBy(asc(envMonitoringStations.sortOrder)),
    db.select().from(envWeatherWarnings).orderBy(asc(envWeatherWarnings.sortOrder)),
  ]);

  const stations = allStations.filter((st) => {
    if (sectionId && sectionId !== 'all' && st.sectionId !== sectionId) return false;
    if (deviceType && deviceType !== 'all' && st.deviceType !== deviceType) return false;
    if (status && status !== 'all' && st.status !== status) return false;
    return true;
  });

  const onlineStations = allStations.filter((s) => s.status !== '离线');
  const maxHourStation = allStations.reduce((best, cur) => {
    const bestVal = best?.hourRainMm ?? -1;
    const curVal = cur.hourRainMm ?? -1;
    return curVal > bestVal ? cur : best;
  }, allStations[0]);

  const maxDayStation = allStations.reduce((best, cur) => {
    const bestVal = best?.dayRainMm ?? -1;
    const curVal = cur.dayRainMm ?? -1;
    return curVal > bestVal ? cur : best;
  }, allStations[0]);

  const activeThresholdWarnings = activeWarnings.filter((w) => w.status === '生效中');

  const sectionRainComparison = SECTION_ORDER.map((sec) => {
    const match = allStations.filter((s) => s.sectionId === sec.sectionId);
    if (match.length === 0) {
      return {
        sectionId: sec.sectionId,
        sectionName: sec.sectionName,
        stationId: null,
        stationName: null,
        hourRainMm: null,
        status: '无测点' as const,
        note: '无测点',
      };
    }
    const primary = match.find((s) => s.status === '超限') ?? match[0];
    if (primary.status === '离线' || primary.hourRainMm === null) {
      return {
        sectionId: sec.sectionId,
        sectionName: sec.sectionName,
        stationId: primary.id,
        stationName: primary.name,
        hourRainMm: null,
        status: '缺测' as const,
        note: '缺测',
      };
    }
    return {
      sectionId: sec.sectionId,
      sectionName: sec.sectionName,
      stationId: primary.id,
      stationName: primary.name,
      hourRainMm: primary.hourRainMm,
      status: primary.status,
      note: `${primary.hourRainMm.toFixed(1)} mm`,
    };
  });

  return NextResponse.json(
    {
      kpis: {
        onlineStations: onlineStations.length,
        totalStations: allStations.length,
        offlineStations: allStations.length - onlineStations.length,
        maxHourRainMm: maxHourStation?.hourRainMm ?? 0,
        maxHourRainStation: maxHourStation ? `${maxHourStation.sectionName} · ${maxHourStation.facilityName}` : '--',
        maxDayRainMm: maxDayStation?.dayRainMm ?? 0,
        maxDayRainStation: maxDayStation ? `${maxDayStation.sectionName} · ${maxDayStation.name}` : '--',
        activeWarningCount: activeThresholdWarnings.length,
        exceedStationName: maxHourStation?.status === '超限' ? maxHourStation.name : '暂无超限测点',
      },
      stations,
      allStations,
      sectionRainComparison,
      activeWarnings: activeThresholdWarnings,
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}
