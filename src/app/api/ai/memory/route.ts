import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { aiMemories } from '@/db/schema';
import { requireSession } from '@/lib/api/auth-guard';

const createMemorySchema = z.object({
  content: z.string().min(4).max(300),
  category: z.enum(['preference', 'standing_rule', 'lesson_learned', 'focus_entity']).default('preference'),
  scope: z.enum(['user', 'project']).default('user'),
});

const patchMemorySchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean().optional(),
  content: z.string().min(4).max(300).optional(),
});

export async function GET() {
  const { session, errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const rows = await db
    .select()
    .from(aiMemories)
    .where(or(eq(aiMemories.scope, 'project'), eq(aiMemories.userId, session.user.id)))
    .orderBy(desc(aiMemories.updatedAt))
    .limit(50);

  return NextResponse.json({ memories: rows });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const parsed = createMemorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: '记忆内容参数无效', detail: parsed.error.flatten() }, { status: 400 });
  }

  const resolvedScope: 'user' | 'project' =
    parsed.data.scope === 'project' && session.user.role === 'admin' ? 'project' : 'user';
  const id = `mem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

  const [created] = await db
    .insert(aiMemories)
    .values({
      id,
      scope: resolvedScope,
      userId: session.user.id,
      category: parsed.data.category,
      content: parsed.data.content.trim(),
      enabled: true,
    })
    .returning();

  return NextResponse.json({ memory: created });
}

export async function PATCH(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const parsed = patchMemorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: '记忆更新参数无效' }, { status: 400 });
  }

  const existing = await db
    .select()
    .from(aiMemories)
    .where(eq(aiMemories.id, parsed.data.id))
    .limit(1);
  if (!existing.length) {
    return NextResponse.json({ error: '未找到记忆条目' }, { status: 404 });
  }
  const row = existing[0];
  if (row.scope === 'project' && session.user.role !== 'admin') {
    return NextResponse.json({ error: '项目级常驻记忆仅限超级管理员修改' }, { status: 403 });
  }
  if (row.scope === 'user' && row.userId !== session.user.id && session.user.role !== 'admin') {
    return NextResponse.json({ error: '无权修改他人个人记忆' }, { status: 403 });
  }

  const [updated] = await db
    .update(aiMemories)
    .set({
      ...(typeof parsed.data.enabled === 'boolean' ? { enabled: parsed.data.enabled } : {}),
      ...(parsed.data.content ? { content: parsed.data.content.trim() } : {}),
      updatedAt: new Date(),
    })
    .where(eq(aiMemories.id, parsed.data.id))
    .returning();

  return NextResponse.json({ memory: updated });
}

export async function DELETE(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) return NextResponse.json({ error: '缺少 id 参数' }, { status: 400 });

  const existing = await db.select().from(aiMemories).where(eq(aiMemories.id, id)).limit(1);
  if (!existing.length) return NextResponse.json({ error: '未找到记忆条目' }, { status: 404 });
  const row = existing[0];
  if (row.scope === 'project' && session.user.role !== 'admin') {
    return NextResponse.json({ error: '项目级记忆仅限超级管理员删除' }, { status: 403 });
  }
  if (row.scope === 'user' && row.userId !== session.user.id && session.user.role !== 'admin') {
    return NextResponse.json({ error: '无权删除他人记忆' }, { status: 403 });
  }

  await db
    .delete(aiMemories)
    .where(
      session.user.role === 'admin'
        ? eq(aiMemories.id, id)
        : and(eq(aiMemories.id, id), eq(aiMemories.userId, session.user.id))
    );

  return NextResponse.json({ deleted: id });
}
