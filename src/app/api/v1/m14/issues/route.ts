import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { blacksoilIssues, blacksoilParcels } from '@/db/schema/domains/m14';
import { formatNowTimeLabel, logM14Audit, requireSession, requireWriteSession } from '../_utils';

const createIssueSchema = z.object({
  parcelId: z.string().trim().min(2).max(24),
  title: z.string().trim().min(2).max(120),
  locationLabel: z.string().trim().min(2).max(80).optional(),
  responsibleUnit: z.string().trim().min(2).max(60).optional(),
  kind: z.enum(['clue', 'confirmed']).optional(),
  note: z.string().trim().max(400).optional(),
});

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = req.nextUrl;
  const sectionId = (searchParams.get('sectionId') ?? 'sec2').trim() || 'sec2';
  const status = (searchParams.get('status') ?? 'all').trim();
  const unit = (searchParams.get('unit') ?? 'all').trim();
  const month = (searchParams.get('month') ?? '2026-11').trim();

  const baseIssues =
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

  const parcelsRows =
    sectionId && sectionId !== 'all'
      ? await db
          .select({
            id: blacksoilParcels.id,
            name: blacksoilParcels.name,
            sectionId: blacksoilParcels.sectionId,
            sectionName: blacksoilParcels.sectionName,
            areaHa: blacksoilParcels.areaHa,
            intersectAreaHa: blacksoilParcels.intersectAreaHa,
            responsibleUnit: blacksoilParcels.responsibleUnit,
          })
          .from(blacksoilParcels)
          .where(eq(blacksoilParcels.sectionId, sectionId))
          .orderBy(asc(blacksoilParcels.sortOrder))
      : await db
          .select({
            id: blacksoilParcels.id,
            name: blacksoilParcels.name,
            sectionId: blacksoilParcels.sectionId,
            sectionName: blacksoilParcels.sectionName,
            areaHa: blacksoilParcels.areaHa,
            intersectAreaHa: blacksoilParcels.intersectAreaHa,
            responsibleUnit: blacksoilParcels.responsibleUnit,
          })
          .from(blacksoilParcels)
          .orderBy(asc(blacksoilParcels.sortOrder));

  const unitSet = new Set<string>();
  baseIssues.forEach((i) => unitSet.add(i.responsibleUnit));
  parcelsRows.forEach((p) => unitSet.add(p.responsibleUnit));

  const scoped = baseIssues.filter((i) => {
    if (month !== 'all' && i.statMonth !== month) return false;
    if (unit !== 'all' && i.responsibleUnit !== unit) return false;
    return true;
  });

  const confirmedAll = scoped.filter((i) => i.kind === 'confirmed');
  const cluesAll = scoped.filter((i) => i.kind === 'clue');

  const filteredIssues =
    status !== 'all' ? scoped.filter((i) => i.status === status) : scoped;

  return NextResponse.json({
    kpis: {
      clueCount: cluesAll.length,
      pendingRectify: confirmedAll.filter((i) => i.status === '待整改').length,
      rectifying: confirmedAll.filter((i) => i.status === '整改中').length,
      pendingReview: confirmedAll.filter((i) => i.status === '待复核').length,
      closed: confirmedAll.filter((i) => i.status === '已销项').length,
      confirmedCount: confirmedAll.length,
    },
    issues: filteredIssues.map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
    })),
    parcels: parcelsRows,
    units: Array.from(unitSet),
  });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse || !session) return errorResponse!;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体 JSON 格式无效' }, { status: 400 });
  }

  const parsed = createIssueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: '线索登记参数无效', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const [parcel] = await db
    .select()
    .from(blacksoilParcels)
    .where(eq(blacksoilParcels.id, parsed.data.parcelId))
    .limit(1);

  if (!parcel) {
    return NextResponse.json({ error: '关联黑土地地块不存在' }, { status: 404 });
  }

  const kind = parsed.data.kind ?? 'clue';
  const suffix = String(Date.now()).slice(-3);
  const id = kind === 'clue' ? `HT-XS-${suffix}` : `HT-ZG-${suffix}`;
  const nowLabel = formatNowTimeLabel();
  const shortTime = nowLabel.slice(5);
  const shortDate = nowLabel.slice(5, 10);
  const unitName = parsed.data.responsibleUnit ?? parcel.responsibleUnit;

  const [created] = await db
    .insert(blacksoilIssues)
    .values({
      id,
      kind,
      parcelId: parcel.id,
      sectionId: parcel.sectionId,
      sectionName: parcel.sectionName,
      locationLabel: parsed.data.locationLabel ?? `${parcel.stake} 地表变化点`,
      title: parsed.data.title,
      responsibleUnit: unitName,
      status: kind === 'clue' ? '待核查' : '待整改',
      isOverdue: false,
      handleTag: kind === 'clue' ? '待核查' : '已派发',
      statMonth: '2026-11',
      latestDate: shortDate,
      deadline: '2026-11-28 17:00',
      reviewDate: '',
      reviewCode: '',
      reviewOpinion:
        parsed.data.note ||
        '由遥感影像对比台账在线登记的核查线索，请环保巡查组现场核实确认。',
      beforePhotoUrl: '/assets/m14_pile_before.png',
      beforePhotoCaption: '影像核查线索登记留影',
      beforePhotoTime: nowLabel,
      afterPhotoUrl: '/assets/m14_pile_after.png',
      afterPhotoCaption: '待现场踏勘或整改后上传',
      afterPhotoTime: '待核查',
      evidences: [
        {
          stage: '核查原图',
          docCode: `XC-${suffix}-01`,
          uploader: session.user.name,
          capturedAt: shortTime,
          actionLabel: '查看原图 ›',
          imageUrl: '/assets/m14_pile_before.png',
          summary: parsed.data.note || parsed.data.title,
        },
      ],
      timeline: [
        {
          title: kind === 'clue' ? '遥感线索登记' : '现场核查立项',
          time: shortTime,
          actor: session.user.name,
          note: parsed.data.note || `关联地块 ${parcel.id} 登记核查事项：${parsed.data.title}`,
          done: true,
        },
      ],
      sortOrder: 0,
    })
    .returning();

  await logM14Audit({
    req,
    userId: session.user.id,
    userName: session.user.name,
    action: 'CREATE_BLACKSOIL_ISSUE',
    target: `${created.id} (${parcel.id})`,
    detail: {
      kind: created.kind,
      title: created.title,
      parcelId: created.parcelId,
    },
  });

  return NextResponse.json(
    {
      issue: {
        ...created,
        updatedAt: created.updatedAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
