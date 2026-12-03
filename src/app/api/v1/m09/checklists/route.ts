import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { uavChecklists } from '@/db/schema/domains/m09';
import { writeAuditLog } from '@/lib/api/audit';
import { PRIVATE_CACHE_HEADERS, requireSession, requireWriteSession } from '@/lib/api/auth-guard';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const category = req.nextUrl.searchParams.get('category') ?? '全部';
  const rows = await db.select().from(uavChecklists).orderBy(asc(uavChecklists.sortOrder));
  const items = category === '全部' ? rows : rows.filter((r) => r.category === category);

  return NextResponse.json(
    {
      items,
      summary: {
        total: rows.length,
        mandatory: rows.filter((r) => r.isMandatory).length,
      },
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse) return errorResponse;

  const body = (await req.json().catch(() => ({}))) as {
    category?: '施工人员' | '机械设施' | '作业环境' | '施工过程';
    itemName?: string;
    isMandatory?: boolean;
    evidenceReq?: string;
    applicableScenes?: string[];
  };
  if (!body.itemName?.trim() || !body.category) {
    return NextResponse.json({ error: '请填写检查项名称与分类' }, { status: 400 });
  }

  const id = `CHK-${Date.now().toString().slice(-5)}`;
  const [inserted] = await db
    .insert(uavChecklists)
    .values({
      id,
      category: body.category,
      itemName: body.itemName.trim(),
      isMandatory: Boolean(body.isMandatory ?? true),
      evidenceReq: body.evidenceReq?.trim() || '现场正射及局部特写取证',
      applicableScenes: Array.isArray(body.applicableScenes) ? body.applicableScenes : ['桥梁专项'],
      sortOrder: 99,
    })
    .returning();

  await writeAuditLog({
    moduleId: 'safety',
    action: 'create_uav_checklist_item',
    target: id,
    detail: { category: body.category, itemName: body.itemName },
    req,
    session,
    swallowError: true,
  });

  return NextResponse.json({ item: inserted });
}

export async function PATCH(req: NextRequest) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse) return errorResponse;

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    isMandatory?: boolean;
    evidenceReq?: string;
  };
  if (!body.id) {
    return NextResponse.json({ error: '缺少清单项 id' }, { status: 400 });
  }

  const patch: Partial<typeof uavChecklists.$inferInsert> = { updatedAt: new Date() };
  if (typeof body.isMandatory === 'boolean') patch.isMandatory = body.isMandatory;
  if (typeof body.evidenceReq === 'string') patch.evidenceReq = body.evidenceReq;

  const updated = await db
    .update(uavChecklists)
    .set(patch)
    .where(eq(uavChecklists.id, body.id))
    .returning();

  if (!updated.length) {
    return NextResponse.json({ error: '未找到指定检查项' }, { status: 404 });
  }

  await writeAuditLog({
    moduleId: 'safety',
    action: 'update_uav_checklist_item',
    target: body.id,
    detail: patch,
    req,
    session,
    swallowError: true,
  });

  return NextResponse.json({ item: updated[0] });
}
