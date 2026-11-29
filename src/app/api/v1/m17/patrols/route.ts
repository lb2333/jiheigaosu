import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { trafficPatrolIssues } from '@/db/schema/domains/m17';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import { formatNowTimeLabel, logM17Audit, requireSession, requireWriteSession } from '../_utils';

const createPatrolSchema = z.object({
  sectionId: z.string().trim().min(2).max(16).default('sec2'),
  direction: z.enum(['北安方向', '明水方向']).default('北安方向'),
  title: z.string().trim().min(2).max(100),
  stake: z.string().trim().min(2).max(40),
  zoneName: z.string().trim().min(2).max(40).default('施工导改过渡区'),
  sourceType: z.enum(['现场巡查', '视频核查', '运行监测', '车辆巡查']).default('现场巡查'),
  findingDesc: z.string().trim().min(2).max(300),
});

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const { searchParams } = req.nextUrl;
  const sectionId = (searchParams.get('sectionId') ?? 'sec2').trim() || 'sec2';
  const direction = (searchParams.get('direction') ?? '北安方向').trim() || '北安方向';
  const patrolDate = (searchParams.get('patrolDate') ?? '2026-11-25').trim();
  const status = (searchParams.get('status') ?? 'all').trim();

  const whereClauses = [];
  if (sectionId !== 'all') {
    whereClauses.push(eq(trafficPatrolIssues.sectionId, sectionId));
  }
  if (direction !== 'all') {
    whereClauses.push(eq(trafficPatrolIssues.direction, direction as '北安方向' | '明水方向'));
  }

  let rows =
    whereClauses.length > 0
      ? await db
          .select()
          .from(trafficPatrolIssues)
          .where(and(...whereClauses))
          .orderBy(asc(trafficPatrolIssues.sortOrder))
      : await db
          .select()
          .from(trafficPatrolIssues)
          .orderBy(asc(trafficPatrolIssues.sortOrder));

  if (rows.length === 0 && sectionId !== 'all') {
    rows = await db
      .select()
      .from(trafficPatrolIssues)
      .where(eq(trafficPatrolIssues.sectionId, sectionId))
      .orderBy(asc(trafficPatrolIssues.sortOrder));
  }

  const dateFiltered =
    patrolDate && patrolDate !== 'all'
      ? rows.filter((r) => r.patrolDate === patrolDate)
      : rows;
  const base = dateFiltered.length > 0 ? dateFiltered : rows;

  const filtered = status !== 'all' ? base.filter((r) => r.status === status) : base;

  return NextResponse.json({
    kpis: {
      total: base.length,
      pendingDisposal: base.filter((r) => r.status === '待处置').length,
      disposing: base.filter((r) => r.status === '处置中').length,
      pendingReview: base.filter((r) => r.status === '待复核').length,
      closed: base.filter((r) => r.status === '已办结').length,
    },
    issues: filtered.map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
    })),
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

  const parsed = createPatrolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: '巡查事项登记参数无效', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const sec = STATIC_WORK_SECTIONS.find((s) => s.id === parsed.data.sectionId);
  const sectionName = sec?.name ?? '二工区';
  const suffix = String(Date.now()).slice(-3);
  const id = `XC-1125-${suffix}`;
  const nowLabel = formatNowTimeLabel();
  const shortClock = nowLabel.slice(11);

  const [created] = await db
    .insert(trafficPatrolIssues)
    .values({
      id,
      sectionId: parsed.data.sectionId,
      sectionName,
      direction: parsed.data.direction,
      patrolDate: '2026-11-25',
      title: parsed.data.title,
      status: '待处置',
      stake: parsed.data.stake,
      zoneName: parsed.data.zoneName,
      sourceType: parsed.data.sourceType,
      reportedAt: shortClock,
      responsibleUnit: `${sectionName}保通班组`,
      schemeCode: 'BT-02-03 / V3.2',
      deadline: '11-25 11:30',
      cameraLabel: '固定点位 CAM-02-07',
      findingDesc: parsed.data.findingDesc,
      reviewResult: '',
      photos: [
        {
          tabKey: 'finding',
          tabLabel: '发现记录',
          imageUrl: '/assets/m17_patrol_barrier.png',
          caption: `发现留影 · ${parsed.data.title}`,
          timestamp: `${nowLabel}:00`,
          cameraTag: '固定点位 CAM-02-07',
        },
        {
          tabKey: 'disposal',
          tabLabel: '处置记录',
          imageUrl: '/assets/m17_diversion_scene.png',
          caption: '处置留影 · 待班组现场处理',
          timestamp: '待处置',
          cameraTag: '固定点位 CAM-02-07',
        },
        {
          tabKey: 'review',
          tabLabel: '复核留影',
          imageUrl: '/assets/m17_patrol_barrier.png',
          caption: '复核留影 · 待处置后复核',
          timestamp: '待复核',
          cameraTag: '固定点位 CAM-02-07',
        },
      ],
      timeline: [
        {
          time: shortClock,
          title: '发现并登记',
          actor: session.user.name,
          note: parsed.data.findingDesc,
          done: true,
        },
      ],
      sortOrder: 0,
    })
    .returning();

  await logM17Audit({
    req,
    userId: session.user.id,
    userName: session.user.name,
    action: 'CREATE_PATROL_ISSUE',
    target: `${created.id} (${created.stake})`,
    detail: { title: created.title, sourceType: created.sourceType },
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
