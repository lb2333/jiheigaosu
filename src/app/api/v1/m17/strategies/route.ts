import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { trafficSpeedStrategies } from '@/db/schema/domains/m17';
import { requireSession } from '../_utils';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = req.nextUrl;
  const sectionId = (searchParams.get('sectionId') ?? 'sec2').trim() || 'sec2';
  const direction = (searchParams.get('direction') ?? '北安方向').trim() || '北安方向';

  let rows = await db
    .select()
    .from(trafficSpeedStrategies)
    .where(
      and(
        eq(trafficSpeedStrategies.sectionId, sectionId === 'all' ? 'sec2' : sectionId),
        eq(trafficSpeedStrategies.direction, direction as '北安方向' | '明水方向')
      )
    )
    .orderBy(asc(trafficSpeedStrategies.sortOrder));

  if (rows.length === 0) {
    rows = await db
      .select()
      .from(trafficSpeedStrategies)
      .where(eq(trafficSpeedStrategies.sectionId, sectionId === 'all' ? 'sec2' : sectionId))
      .orderBy(asc(trafficSpeedStrategies.sortOrder));
  }

  if (rows.length === 0) {
    rows = await db
      .select()
      .from(trafficSpeedStrategies)
      .orderBy(asc(trafficSpeedStrategies.sortOrder));
  }

  return NextResponse.json({
    strategies: rows.map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}
