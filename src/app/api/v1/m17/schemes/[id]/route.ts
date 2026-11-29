import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { trafficDiversionSchemes } from '@/db/schema/domains/m17';
import { logM17Audit, requireWriteSession } from '../../_utils';

const patchSchemeSchema = z.object({
  executionStatus: z.enum(['当前执行', '已归档']),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse || !session) return errorResponse!;

  const { id } = await context.params;
  const schemeId = decodeURIComponent(id).trim();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体 JSON 格式无效' }, { status: 400 });
  }

  const parsed = patchSchemeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: '保通方案状态参数无效', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select()
    .from(trafficDiversionSchemes)
    .where(eq(trafficDiversionSchemes.id, schemeId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: '保通方案版本不存在' }, { status: 404 });
  }

  const updated = await db.transaction(async (tx) => {
    if (parsed.data.executionStatus === '当前执行') {
      await tx
        .update(trafficDiversionSchemes)
        .set({ executionStatus: '已归档', updatedAt: new Date() })
        .where(
          and(
            eq(trafficDiversionSchemes.sectionId, existing.sectionId),
            eq(trafficDiversionSchemes.direction, existing.direction)
          )
        );
    }

    const [row] = await tx
      .update(trafficDiversionSchemes)
      .set({
        executionStatus: parsed.data.executionStatus,
        updatedAt: new Date(),
      })
      .where(eq(trafficDiversionSchemes.id, schemeId))
      .returning();

    return row;
  });

  await logM17Audit({
    req,
    userId: session.user.id,
    userName: session.user.name,
    action: 'SWITCH_DIVERSION_SCHEME',
    target: `${updated.code} ${updated.version}`,
    detail: {
      sectionId: updated.sectionId,
      direction: updated.direction,
      executionStatus: updated.executionStatus,
    },
  });

  return NextResponse.json({
    scheme: {
      ...updated,
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}
