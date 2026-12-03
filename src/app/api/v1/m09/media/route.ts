import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { uavMediaAssets, type MediaUsageTag } from '@/db/schema/domains/m09';
import { writeAuditLog } from '@/lib/api/audit';
import { PRIVATE_CACHE_HEADERS, requireSession, requireWriteSession } from '@/lib/api/auth-guard';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const sectionId = sp.get('sectionId') ?? 'all';
  const mediaType = sp.get('mediaType') ?? '全部';
  const usage = sp.get('usage') ?? 'all';

  const rows = await db.select().from(uavMediaAssets).orderBy(asc(uavMediaAssets.sortOrder));
  const filtered = rows.filter((r) => {
    if (sectionId && sectionId !== 'all' && r.sectionId !== sectionId) return false;
    if (mediaType && mediaType !== '全部' && r.mediaType !== mediaType) return false;
    if (usage && usage !== 'all' && !r.usageTags.includes(usage as MediaUsageTag)) return false;
    return true;
  });

  return NextResponse.json(
    {
      items: filtered,
      kpis: {
        total: filtered.length,
        clearCount: filtered.filter((i) => i.clarityStatus === '清晰').length,
        completeCount: filtered.filter((i) => i.completenessStatus === '完整').length,
        avgCoverage: filtered.length
          ? Math.round((filtered.reduce((s, i) => s + i.coveragePct, 0) / filtered.length) * 10) / 10
          : 0,
      },
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}

export async function PATCH(req: NextRequest) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse) return errorResponse;

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    clarityStatus?: '清晰' | '局部模糊待补拍';
    completenessStatus?: '完整' | '缺漏待补采';
    coveragePct?: number;
  };
  if (!body.id) {
    return NextResponse.json({ error: '缺少影像成果编号 id' }, { status: 400 });
  }

  const patch: Partial<typeof uavMediaAssets.$inferInsert> = { updatedAt: new Date() };
  if (body.clarityStatus) patch.clarityStatus = body.clarityStatus;
  if (body.completenessStatus) patch.completenessStatus = body.completenessStatus;
  if (typeof body.coveragePct === 'number') patch.coveragePct = body.coveragePct;

  const updated = await db
    .update(uavMediaAssets)
    .set(patch)
    .where(eq(uavMediaAssets.id, body.id))
    .returning();

  if (!updated.length) {
    return NextResponse.json({ error: '未找到指定影像成果' }, { status: 404 });
  }

  await writeAuditLog({
    moduleId: 'safety',
    action: 'update_uav_media_quality',
    target: body.id,
    detail: patch,
    req,
    session,
    swallowError: true,
  });

  return NextResponse.json({ item: updated[0] });
}
