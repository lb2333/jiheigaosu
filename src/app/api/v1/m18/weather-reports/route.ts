import { NextRequest, NextResponse } from 'next/server';
import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { envMonitoringStations, envWeatherReports, envWeatherWarnings } from '@/db/schema/domains/m18';
import { writeAuditLog } from '@/lib/api/audit';
import { formatNowLabels, PRIVATE_CACHE_HEADERS, requireSession, requireWriteSession } from '@/lib/api/auth-guard';

export async function GET() {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const [reports, stations, warnings] = await Promise.all([
    db.select().from(envWeatherReports).orderBy(asc(envWeatherReports.sortOrder)),
    db.select().from(envMonitoringStations).orderBy(asc(envMonitoringStations.sortOrder)),
    db.select().from(envWeatherWarnings).orderBy(asc(envWeatherWarnings.sortOrder)),
  ]);

  return NextResponse.json(
    {
      reports,
      activeWarnings: warnings.filter((w) => w.status === '生效中'),
      stationsCount: stations.length,
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse) return errorResponse;

  const body = (await req.json().catch(() => ({}))) as {
    periodLabel?: string;
    sectionScope?: string;
    tempRangeC?: string;
    rainfallMm?: number;
    visibilityKm?: number;
    windLevel?: string;
    weatherSummary?: string;
    trafficLinkTip?: string;
    progressLinkTip?: string;
  };

  if (!body.weatherSummary?.trim()) {
    return NextResponse.json({ error: '请填写天气过程概况' }, { status: 400 });
  }

  const now = formatNowLabels();
  const id = `WTR-${now.dateCompact}-${Date.now().toString().slice(-3)}`;

  const [inserted] = await db
    .insert(envWeatherReports)
    .values({
      id,
      reportDate: now.date,
      periodLabel: body.periodLabel?.trim() || `${now.hm} 专题天气汇报`,
      sectionScope: body.sectionScope?.trim() || '全线（一至六工区）',
      tempRangeC: body.tempRangeC?.trim() || '-2.0 ~ +2.0 ℃',
      rainfallMm: Number(body.rainfallMm ?? 0),
      visibilityKm: Number(body.visibilityKm ?? 8.0),
      windLevel: body.windLevel?.trim() || '东北风 3 级',
      weatherSummary: body.weatherSummary.trim(),
      trafficLinkTip: body.trafficLinkTip?.trim() || '建议维持常态化保通巡查',
      progressLinkTip: body.progressLinkTip?.trim() || '正常按节点计划推进',
      reporter: session.user.name || session.user.email || '值班员',
      status: '已发布',
      sortOrder: 0,
    })
    .returning();

  await writeAuditLog({
    moduleId: 'environment',
    action: 'create_weather_report',
    target: id,
    detail: { sectionScope: inserted.sectionScope, rainfallMm: inserted.rainfallMm },
    req,
    session,
    swallowError: true,
  });

  return NextResponse.json({ item: inserted });
}
