import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { trafficDiversionSchemes } from '@/db/schema/domains/m17';
import { requireSession } from '../_utils';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = req.nextUrl;
  const sectionId = (searchParams.get('sectionId') ?? 'sec2').trim() || 'sec2';
  const direction = (searchParams.get('direction') ?? '北安方向').trim() || '北安方向';
  const stage = (searchParams.get('stage') ?? 'all').trim();
  const approvalStatus = (searchParams.get('approvalStatus') ?? 'all').trim();

  const whereClauses = [];
  if (sectionId !== 'all') {
    whereClauses.push(eq(trafficDiversionSchemes.sectionId, sectionId));
  }
  if (direction !== 'all') {
    whereClauses.push(eq(trafficDiversionSchemes.direction, direction as '北安方向' | '明水方向'));
  }

  let rows =
    whereClauses.length > 0
      ? await db
          .select()
          .from(trafficDiversionSchemes)
          .where(and(...whereClauses))
          .orderBy(asc(trafficDiversionSchemes.sortOrder))
      : await db
          .select()
          .from(trafficDiversionSchemes)
          .orderBy(asc(trafficDiversionSchemes.sortOrder));

  if (rows.length === 0 && sectionId !== 'all') {
    rows = await db
      .select()
      .from(trafficDiversionSchemes)
      .where(eq(trafficDiversionSchemes.sectionId, sectionId))
      .orderBy(asc(trafficDiversionSchemes.sortOrder));
  }

  const filtered = rows.filter((r) => {
    if (stage !== 'all' && r.stageFullName !== stage && r.stageLabel !== stage) return false;
    if (approvalStatus !== 'all' && r.approvalStatus !== approvalStatus) return false;
    return true;
  });

  return NextResponse.json({
    schemes: (filtered.length > 0 ? filtered : rows).map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}
