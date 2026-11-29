import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { trafficSpeedStrategies } from '@/db/schema/domains/m17';
import { formatNowTimeLabel, logM17Audit, requireWriteSession } from '../../_utils';

const patchStrategySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('confirm_readback'),
    deviceId: z.string().trim().min(2).max(40),
  }),
  z.object({
    action: z.literal('update_limits'),
    limits: z.array(z.number().int().min(40).max(110)).length(3),
  }),
]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireWriteSession();
  if (errorResponse || !session) return errorResponse!;

  const { id } = await context.params;
  const strategyId = decodeURIComponent(id).trim();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体 JSON 格式无效' }, { status: 400 });
  }

  const parsed = patchStrategySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: '调速策略操作参数无效', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select()
    .from(trafficSpeedStrategies)
    .where(eq(trafficSpeedStrategies.id, strategyId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: '调速策略批次不存在' }, { status: 404 });
  }

  const payload = parsed.data;
  const nowTime = formatNowTimeLabel().slice(11) + ':12';

  if (payload.action === 'confirm_readback') {
    const devIdx = existing.devices.findIndex((d) => d.deviceId === payload.deviceId);
    if (devIdx < 0) {
      return NextResponse.json({ error: '目标诱导设备不存在' }, { status: 404 });
    }

    const nextDevices = existing.devices.map((d, idx) =>
      idx === devIdx
        ? {
            ...d,
            readbackKmh: d.commandKmh,
            readbackAt: nowTime,
            resultStatus: '已确认' as const,
          }
        : d
    );

    const nextSegments = existing.segments.map((s, idx) =>
      idx === devIdx ? { ...s, receiptStatus: '已回读' } : s
    );

    const [updated] = await db
      .update(trafficSpeedStrategies)
      .set({
        devices: nextDevices,
        segments: nextSegments,
        updatedAt: new Date(),
      })
      .where(eq(trafficSpeedStrategies.id, strategyId))
      .returning();

    await logM17Audit({
      req,
      userId: session.user.id,
      userName: session.user.name,
      action: 'CONFIRM_DEVICE_READBACK',
      target: `${strategyId} · ${payload.deviceId}`,
      detail: { deviceId: payload.deviceId, readbackAt: nowTime },
    });

    return NextResponse.json({
      strategy: {
        ...updated,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  }

  // update_limits
  const [s1, s2, s3] = payload.limits;
  const diff12 = s1 - s2;
  const diff23 = s2 - s3;
  if (diff12 < 0 || diff23 < 0 || diff12 > 20 || diff23 > 20) {
    return NextResponse.json(
      { error: '校核未通过：分段限速必须逐级递减且相邻级差不得超过 20 km/h' },
      { status: 400 }
    );
  }

  const nextSegments = existing.segments.map((s, idx) => ({
    ...s,
    limitKmh: payload.limits[idx] ?? s.limitKmh,
    receiptStatus: '已回读',
  }));

  const nextDevices = existing.devices.map((d, idx) => ({
    ...d,
    commandKmh: payload.limits[idx] ?? d.commandKmh,
    readbackKmh: payload.limits[idx] ?? d.commandKmh,
    readbackAt: nowTime,
    resultStatus: '已确认' as const,
  }));

  const nextConstraints = [
    {
      title: '相邻区段速度差',
      passed: true,
      detail: `${s1} → ${s2} → ${s3} km/h，两处级差分别为 ${diff12} / ${diff23} km/h。`,
    },
    ...existing.constraints.slice(1),
  ];

  const [updated] = await db
    .update(trafficSpeedStrategies)
    .set({
      segments: nextSegments,
      devices: nextDevices,
      constraints: nextConstraints,
      updatedAt: new Date(),
    })
    .where(eq(trafficSpeedStrategies.id, strategyId))
    .returning();

  await logM17Audit({
    req,
    userId: session.user.id,
    userName: session.user.name,
    action: 'UPDATE_SPEED_STRATEGY',
    target: strategyId,
    detail: { limits: payload.limits },
  });

  return NextResponse.json({
    strategy: {
      ...updated,
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}
