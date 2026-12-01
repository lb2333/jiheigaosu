import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { auditLogs } from '@/db/schema';
import { requireSession, requireWriteSession } from '@/lib/api/auth-guard';
import { runExecuteDeviceControl } from '@/lib/ai/tools/device-control';
import { runPushTodoTask } from '@/lib/ai/tools/workflow';

const confirmSchema = z.discriminatedUnion('actionKind', [
  z.object({
    actionKind: z.literal('device_control'),
    approved: z.boolean(),
    deviceType: z.enum(['uav_patrol', 'vms_publish', 'speed_limit', 'camera_capture']),
    targetId: z.string().min(1),
    targetName: z.string().min(1),
    commandSummary: z.string().min(1),
    parameters: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
    sectionId: z.string().optional(),
  }),
  z.object({
    actionKind: z.literal('todo_push'),
    approved: z.boolean(),
    title: z.string().min(2).max(120),
    sectionName: z.string().min(1),
    dueDate: z.string().min(1),
    category: z.enum(['nodes', 'issues', 'collab']).default('issues'),
    statusTone: z.enum(['warn', 'info']).default('warn'),
  }),
]);

export async function GET() {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const logs = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.moduleId, 'ai'))
    .orderBy(desc(auditLogs.createdAt))
    .limit(12);

  return NextResponse.json({ logs });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireWriteSession(
    '权限不足：仅管理员、工程师或监理可确认执行设备控制或推送重点待办'
  );
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: '确认参数无效', detail: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  if (!data.approved) {
    return NextResponse.json({
      cancelled: true,
      result: {
        cardType: data.actionKind === 'todo_push' ? 'todo_pushed' : 'device_control',
        status: 'denied',
        message: '操作员已取消本次指令，未向现场设备下发任何控制动作。',
      },
    });
  }

  if (data.actionKind === 'todo_push') {
    const result = await runPushTodoTask({
      title: data.title,
      sectionName: data.sectionName,
      dueDate: data.dueDate,
      category: data.category,
      statusTone: data.statusTone,
      session,
    });
    return NextResponse.json({ cancelled: false, result });
  }

  const result = await runExecuteDeviceControl({
    deviceType: data.deviceType,
    targetId: data.targetId,
    targetName: data.targetName,
    commandSummary: data.commandSummary,
    parameters: data.parameters,
    sectionId: data.sectionId,
    session,
  });
  return NextResponse.json({ cancelled: false, result });
}
