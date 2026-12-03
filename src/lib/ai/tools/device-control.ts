import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { publishBoards, speedStrategies, uavFleet, videoCameras } from '@/db/schema';
import type { AuthSession } from '@/lib/api/auth-guard';
import { executeRealBusinessAction } from '@/lib/ai/tools/real-actions';
import type { DeviceControlResultCard } from '@/lib/ai/types';

export type DeviceControlType = 'uav_patrol' | 'vms_publish' | 'speed_limit' | 'camera_capture';

const DEVICE_TO_ACTION_MAP = {
  uav_patrol: 'dispatch_uav_task',
  vms_publish: 'draft_vms_publish',
  speed_limit: 'propose_speed_strategy',
  camera_capture: 'trigger_camera_capture',
} as const;

export async function runExecuteDeviceControl(params: {
  deviceType: DeviceControlType;
  targetId: string;
  targetName: string;
  commandSummary: string;
  parameters: Record<string, string | number | boolean>;
  sectionId?: string;
  session?: AuthSession;
}): Promise<DeviceControlResultCard> {
  let verifiedTarget = `${params.targetName} (${params.targetId})`;

  if (params.deviceType === 'uav_patrol') {
    const rows = await db.select().from(uavFleet).where(eq(uavFleet.id, params.targetId)).limit(1);
    if (rows[0]) {
      verifiedTarget = `${rows[0].name}（${rows[0].hangarName} · 电量 ${rows[0].battery}%）`;
    }
  } else if (params.deviceType === 'vms_publish') {
    const rows = await db.select().from(publishBoards).where(eq(publishBoards.id, params.targetId)).limit(1);
    if (rows[0]) {
      verifiedTarget = `${rows[0].pointName}（${rows[0].stake} · ${rows[0].spec}）`;
    }
  } else if (params.deviceType === 'speed_limit') {
    const rows = await db.select().from(speedStrategies).where(eq(speedStrategies.segId, params.targetId)).limit(1);
    if (rows[0]) {
      verifiedTarget = `${rows[0].segName}（建议限速 ${rows[0].suggestInner}/${rows[0].suggestOuter} km/h）`;
    }
  } else if (params.deviceType === 'camera_capture') {
    const rows = await db.select().from(videoCameras).where(eq(videoCameras.id, params.targetId)).limit(1);
    if (rows[0]) {
      verifiedTarget = `${rows[0].name}（${rows[0].stake} · ${rows[0].status}）`;
    }
  }

  const actionType = DEVICE_TO_ACTION_MAP[params.deviceType];
  const executed = await executeRealBusinessAction(
    {
      actionType,
      approved: true,
      params: {
        ...params.parameters,
        targetId: params.targetId,
        targetName: params.targetName,
        commandSummary: params.commandSummary,
        sectionId: params.sectionId ?? 'sec2',
        boardId: params.targetId,
        uavId: params.targetId,
        segId: params.targetId,
        cameraId: params.targetId,
        publishImmediately: params.deviceType === 'vms_publish',
      },
    },
    params.session
  );

  return {
    cardType: 'device_control',
    status: executed.status,
    deviceType: params.deviceType,
    targetId: params.targetId,
    targetName: verifiedTarget,
    commandSummary: params.commandSummary,
    executedAt: executed.executedAt,
    operator: executed.operator,
    recordId: executed.recordId,
    message: executed.message,
    jumpHref: executed.jumpHref,
    jumpLabel: executed.jumpLabel,
    _evidence: executed._evidence,
  };
}
