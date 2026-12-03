import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { aiPatrolReports } from '@/db/schema';
import { requireSession } from '@/lib/api/auth-guard';
import { runProactivePatrol } from '@/lib/ai/patrol-engine';

const createPatrolSchema = z.object({
  scopeSectionId: z.string().optional(),
  triggerType: z.enum(['manual', 'scheduled', 'threshold']).optional(),
});

const patchPatrolSchema = z.object({
  id: z.string().optional(),
  markAllRead: z.boolean().optional(),
  unread: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '12');
  const limit = Math.min(Math.max(limitParam || 12, 1), 30);

  const reports = await db
    .select()
    .from(aiPatrolReports)
    .orderBy(desc(aiPatrolReports.createdAt))
    .limit(limit);

  const unreadCount = reports.filter((r) => r.unread).length;

  return NextResponse.json({
    unreadCount,
    reports,
  });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  let rawBody: unknown = {};
  try {
    rawBody = await req.json();
  } catch {
    rawBody = {};
  }

  const parsed = createPatrolSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: '巡检参数无效', detail: parsed.error.flatten() }, { status: 400 });
  }

  const report = await runProactivePatrol({
    scopeSectionId: parsed.data.scopeSectionId,
    triggerType: parsed.data.triggerType ?? 'manual',
    session,
  });

  return NextResponse.json({ report });
}

export async function PATCH(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const parsed = patchPatrolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: '更新参数无效' }, { status: 400 });
  }

  if (parsed.data.markAllRead) {
    await db
      .update(aiPatrolReports)
      .set({ unread: false })
      .where(eq(aiPatrolReports.unread, true));
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.id) {
    await db
      .update(aiPatrolReports)
      .set({ unread: parsed.data.unread ?? false })
      .where(eq(aiPatrolReports.id, parsed.data.id));
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: '缺少 id 或 markAllRead 参数' }, { status: 400 });
}
