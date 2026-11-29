import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { trafficBottleneckMonitors } from '@/db/schema/domains/m17';
import { requireSession } from '../_utils';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = req.nextUrl;
  const sectionId = (searchParams.get('sectionId') ?? 'sec2').trim() || 'sec2';
  const direction = (searchParams.get('direction') ?? '北安方向').trim() || '北安方向';
  const captureTime = (searchParams.get('captureTime') ?? '').trim();

  let rows = await db
    .select()
    .from(trafficBottleneckMonitors)
    .where(
      and(
        eq(trafficBottleneckMonitors.sectionId, sectionId === 'all' ? 'sec2' : sectionId),
        eq(trafficBottleneckMonitors.direction, direction as '北安方向' | '明水方向')
      )
    )
    .orderBy(asc(trafficBottleneckMonitors.sortOrder));

  if (rows.length === 0) {
    rows = await db
      .select()
      .from(trafficBottleneckMonitors)
      .where(eq(trafficBottleneckMonitors.sectionId, sectionId === 'all' ? 'sec2' : sectionId))
      .orderBy(asc(trafficBottleneckMonitors.sortOrder));
  }

  if (rows.length === 0) {
    rows = await db
      .select()
      .from(trafficBottleneckMonitors)
      .orderBy(asc(trafficBottleneckMonitors.sortOrder));
  }

  const active =
    (captureTime ? rows.find((r) => r.captureTime === captureTime) : undefined) ?? rows[0] ?? null;

  return NextResponse.json({
    monitor: active
      ? {
          ...active,
          updatedAt: active.updatedAt.toISOString(),
        }
      : null,
    captureTimes: rows.map((r) => r.captureTime),
  });
}
