import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { trafficLosRecords } from '@/db/schema/domains/m17';
import { requireSession } from '../_utils';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = req.nextUrl;
  const sectionId = (searchParams.get('sectionId') ?? 'sec2').trim() || 'sec2';
  const direction = (searchParams.get('direction') ?? '北安方向').trim() || '北安方向';

  let rows = await db
    .select()
    .from(trafficLosRecords)
    .where(
      and(
        eq(trafficLosRecords.sectionId, sectionId === 'all' ? 'sec2' : sectionId),
        eq(trafficLosRecords.direction, direction as '北安方向' | '明水方向')
      )
    )
    .orderBy(asc(trafficLosRecords.sortOrder));

  if (rows.length === 0) {
    rows = await db
      .select()
      .from(trafficLosRecords)
      .where(eq(trafficLosRecords.sectionId, sectionId === 'all' ? 'sec2' : sectionId))
      .orderBy(asc(trafficLosRecords.sortOrder));
  }

  if (rows.length === 0) {
    rows = await db
      .select()
      .from(trafficLosRecords)
      .orderBy(asc(trafficLosRecords.sortOrder));
  }

  return NextResponse.json({
    records: rows.map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}
