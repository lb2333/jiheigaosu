import { NextRequest, NextResponse } from 'next/server';
import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { uavMediaAssets, type MediaUsageTag } from '@/db/schema/domains/m09';
import { videoCameras } from '@/db/schema/domains/m10';
import { PRIVATE_CACHE_HEADERS, requireSession } from '@/lib/api/auth-guard';

const VALID_USAGES = new Set<MediaUsageTag>(['progress', 'quality', 'safety']);

/**
 * 统一跨主线影像共享网关：
 * 同一固定视频/无人机影像源仅保存一份，按 usage=progress|quality|safety 用途筛选，
 * 确保进度管理、质量管理、安全管理三主线不重复取证、不重复统计。
 */
export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const rawUsage = (sp.get('usage') ?? 'progress').trim() as MediaUsageTag;
  const usage: MediaUsageTag = VALID_USAGES.has(rawUsage) ? rawUsage : 'progress';
  const sectionId = (sp.get('sectionId') ?? '').trim();
  const batchCode = (sp.get('batchCode') ?? '').trim().toLowerCase();
  const mediaType = (sp.get('mediaType') ?? '').trim();

  const [allCameras, allUavAssets] = await Promise.all([
    db.select().from(videoCameras).orderBy(asc(videoCameras.sortOrder)),
    db.select().from(uavMediaAssets).orderBy(asc(uavMediaAssets.sortOrder)),
  ]);

  const cameras = allCameras.filter((cam) => {
    const tags = Array.isArray(cam.usageTags) ? cam.usageTags : ['safety'];
    if (!tags.includes(usage)) return false;
    if (sectionId && sectionId !== 'all' && cam.sectionId !== sectionId) return false;
    if (
      batchCode &&
      !cam.linkedBatchCode.toLowerCase().includes(batchCode) &&
      !cam.linkedObjectCode.toLowerCase().includes(batchCode) &&
      !cam.name.toLowerCase().includes(batchCode)
    ) {
      return false;
    }
    return true;
  });

  const uavAssets = allUavAssets.filter((asset) => {
    const tags = Array.isArray(asset.usageTags) ? asset.usageTags : ['safety'];
    if (!tags.includes(usage)) return false;
    if (sectionId && sectionId !== 'all' && asset.sectionId !== sectionId) return false;
    if (mediaType && mediaType !== '全部' && asset.mediaType !== mediaType) return false;
    if (
      batchCode &&
      !asset.linkedQualityBatch.toLowerCase().includes(batchCode) &&
      !asset.linkedProgressNode.toLowerCase().includes(batchCode) &&
      !asset.location.toLowerCase().includes(batchCode)
    ) {
      return false;
    }
    return true;
  });

  const onlineCameras = cameras.filter((c) => c.status === '在线').length;
  const clearUav = uavAssets.filter((u) => u.clarityStatus === '清晰').length;
  const completeUav = uavAssets.filter((u) => u.completenessStatus === '完整').length;

  return NextResponse.json(
    {
      usage,
      dedupPolicy: '同一视频/无人机源按用途标签筛选，跨进度/质量/安全主线不重复取证',
      summary: {
        totalCameras: cameras.length,
        onlineCameras,
        totalUavAssets: uavAssets.length,
        clarityPassRate: uavAssets.length ? Math.round((clearUav / uavAssets.length) * 100) : 100,
        completeCount: completeUav,
        avgCoveragePct: uavAssets.length
          ? Math.round((uavAssets.reduce((s, a) => s + a.coveragePct, 0) / uavAssets.length) * 10) / 10
          : 0,
      },
      cameras,
      uavAssets,
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}
