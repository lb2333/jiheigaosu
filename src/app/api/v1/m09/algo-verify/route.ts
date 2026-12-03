import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { uavAlgoValidations } from '@/db/schema/domains/m09';
import { writeAuditLog } from '@/lib/api/audit';
import { formatNowLabels, PRIVATE_CACHE_HEADERS, requireSession, requireWriteSession } from '@/lib/api/auth-guard';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const status = req.nextUrl.searchParams.get('status') ?? '全部';
  const rows = await db.select().from(uavAlgoValidations).orderBy(asc(uavAlgoValidations.sortOrder));
  const items = status === '全部' ? rows : rows.filter((r) => r.status === status);

  return NextResponse.json(
    {
      items,
      summary: {
        total: rows.length,
        verifiedCount: rows.filter((r) => r.status === '已验证适用').length,
        retestingCount: rows.filter((r) => r.status === '优化复测中').length,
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
    status?: '已验证适用' | '优化复测中';
    optimizationNote?: string;
    fieldVerifyResult?: string;
    precisionPct?: number;
  };
  if (!body.id) {
    return NextResponse.json({ error: '缺少算法验证记录 id' }, { status: 400 });
  }

  const now = formatNowLabels();
  const patch: Partial<typeof uavAlgoValidations.$inferInsert> = {
    retestDate: now.date,
    updatedAt: new Date(),
  };
  if (body.status) patch.status = body.status;
  if (typeof body.optimizationNote === 'string') patch.optimizationNote = body.optimizationNote;
  if (typeof body.fieldVerifyResult === 'string') patch.fieldVerifyResult = body.fieldVerifyResult;
  if (typeof body.precisionPct === 'number') patch.precisionPct = body.precisionPct;

  const updated = await db
    .update(uavAlgoValidations)
    .set(patch)
    .where(eq(uavAlgoValidations.id, body.id))
    .returning();

  if (!updated.length) {
    return NextResponse.json({ error: '未找到算法验证记录' }, { status: 404 });
  }

  await writeAuditLog({
    moduleId: 'safety',
    action: 'update_uav_algo_validation',
    target: body.id,
    detail: patch,
    req,
    session,
    swallowError: true,
  });

  return NextResponse.json({ item: updated[0] });
}
