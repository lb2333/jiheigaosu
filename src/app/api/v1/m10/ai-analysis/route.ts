import { NextRequest, NextResponse } from 'next/server';
import { asc, desc } from 'drizzle-orm';
import { db } from '@/db';
import { safetyAiAlerts } from '@/db/schema/domains/m04';
import { videoCameras } from '@/db/schema/domains/m10';
import { PRIVATE_CACHE_HEADERS } from '@/lib/api/auth-guard';
import { requireSession, SECTION_ID_BY_NAME } from '../_utils';

const AI_CATEGORIES = ['未戴安全帽', '人员聚集', '跨界闯入', '烟火识别', '车辆拥堵', '异常事件'];

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const rawSection = (sp.get('sectionId') || sp.get('section') || '').trim();
  const sectionId =
    rawSection && rawSection !== 'all'
      ? SECTION_ID_BY_NAME[rawSection] || rawSection
      : '';
  const algorithm = (sp.get('algorithm') || '').trim();
  const status = (sp.get('status') || '').trim();

  const [alerts, cameras] = await Promise.all([
    db.select().from(safetyAiAlerts).orderBy(desc(safetyAiAlerts.id)),
    db.select().from(videoCameras).orderBy(asc(videoCameras.sortOrder)),
  ]);

  const enriched = alerts.map((a, idx) => {
    const cam = cameras.find((c) => c.name.includes(a.camera) || c.sectionId === a.sectionId) ?? cameras[idx % Math.max(1, cameras.length)];
    return {
      id: a.id,
      sectionId: a.sectionId,
      location: a.location,
      shortLoc: a.shortLoc,
      cameraId: cam?.id || `CAM-AI-${idx + 1}`,
      cameraName: a.camera,
      sceneType: cam?.sceneType || 'bridgePier',
      algorithm: a.algorithm,
      event: a.event,
      alertTime: a.alertTime,
      confidencePct: Math.min(99.2, 88.5 + ((idx * 3.7) % 10)),
      status: a.status,
      linkedHazardId: a.linkedHazardId || '',
      snapshotLabel: `${a.shortTime} · AI抓拍核验帧`,
    };
  });

  const items = enriched.filter((item) => {
    if (sectionId && item.sectionId !== sectionId) return false;
    if (algorithm && algorithm !== 'all' && !item.algorithm.includes(algorithm)) return false;
    if (status && status !== 'all' && item.status !== status) return false;
    return true;
  });

  const algoStats = AI_CATEGORIES.map((name) => ({
    name,
    count: enriched.filter((i) => i.algorithm.includes(name.slice(0, 2))).length || 1,
  }));

  return NextResponse.json(
    {
      kpis: {
        totalAlerts: enriched.length,
        pendingReview: enriched.filter((i) => i.status === '待核实').length,
        confirmedCount: enriched.filter((i) => i.status !== '待核实').length,
        enabledAlgorithms: AI_CATEGORIES.length,
      },
      algoStats,
      items,
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}
