import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { blacksoilIssues, blacksoilParcels } from '@/db/schema/domains/m14';
import {
  CORRIDOR_CENTERLINE,
  CORRIDOR_POLYGON,
  EPOCH_META,
  WORLD_H,
  WORLD_W,
} from '@/modules/m14_blacksoil/types';
import { requireSession } from '../_utils';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = req.nextUrl;
  const sectionId = (searchParams.get('sectionId') ?? '').trim();
  const keyword = (searchParams.get('keyword') ?? '').trim().toLowerCase();

  const rows =
    sectionId && sectionId !== 'all'
      ? await db
          .select()
          .from(blacksoilParcels)
          .where(eq(blacksoilParcels.sectionId, sectionId))
          .orderBy(asc(blacksoilParcels.sortOrder))
      : await db
          .select()
          .from(blacksoilParcels)
          .orderBy(asc(blacksoilParcels.sortOrder));

  const issuesRows =
    sectionId && sectionId !== 'all'
      ? await db
          .select()
          .from(blacksoilIssues)
          .where(eq(blacksoilIssues.sectionId, sectionId))
          .orderBy(asc(blacksoilIssues.sortOrder))
      : await db
          .select()
          .from(blacksoilIssues)
          .orderBy(asc(blacksoilIssues.sortOrder));

  const issuesByParcel = new Map<string, Array<(typeof issuesRows)[number]>>();
  for (const iss of issuesRows) {
    const list = issuesByParcel.get(iss.parcelId) ?? [];
    list.push(iss);
    issuesByParcel.set(iss.parcelId, list);
  }

  const filtered = keyword
    ? rows.filter(
        (p) =>
          p.id.toLowerCase().includes(keyword) ||
          p.name.toLowerCase().includes(keyword) ||
          p.stake.toLowerCase().includes(keyword) ||
          p.sectionName.toLowerCase().includes(keyword)
      )
    : rows;

  return NextResponse.json({
    epochs: EPOCH_META,
    corridor: {
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      centerline: CORRIDOR_CENTERLINE,
      polygon: CORRIDOR_POLYGON,
    },
    parcels: filtered.map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
      linkedIssues: (issuesByParcel.get(row.id) ?? []).map((i) => ({
        ...i,
        updatedAt: i.updatedAt.toISOString(),
      })),
    })),
  });
}
