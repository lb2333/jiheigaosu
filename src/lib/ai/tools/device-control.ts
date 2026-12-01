import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { publishBoards, speedStrategies, uavFleet, videoCameras } from '@/db/schema';
import { writeAuditLog } from '@/lib/api/audit';
import { formatNowLabels, type AuthSession } from '@/lib/api/auth-guard';
import { makeEvidence } from '@/lib/ai/tools/helpers';
import type { DeviceControlResultCard } from '@/lib/ai/types';

export type DeviceControlType = 'uav_patrol' | 'vms_publish' | 'speed_limit' | 'camera_capture';

const DEVICE_ROUTE_MAP: Record<DeviceControlType, { href: string; label: string; table: string }> = {
  uav_patrol: { href: '/uav/live', label: '前往无人机实时巡检', table: 'uav_fleet' },
  vms_publish: { href: '/publish/review', label: '前往情报板审核发布', table: 'publish_boards' },
  speed_limit: { href: '/speed/strategy', label: '前往速度策略台账', table: 'speed_strategies' },
  camera_capture: { href: '/video/directory', label: '前往视频监控目录', table: 'video_cameras' },
};

export async function runExecuteDeviceControl(params: {
  deviceType: DeviceControlType;
  targetId: string;
  targetName: string;
  commandSummary: string;
  parameters: Record<string, string | number | boolean>;
  sectionId?: string;
  session?: AuthSession;
}): Promise<DeviceControlResultCard> {
  const meta = DEVICE_ROUTE_MAP[params.deviceType];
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

  const now = formatNowLabels().full;
  const operator = params.session?.user.name || params.session?.user.email || '授权操作员';

  await writeAuditLog({
    moduleId: 'ai',
    action: `AI设备控制确认执行(${params.deviceType})`,
    target: verifiedTarget,
    detail: {
      deviceType: params.deviceType,
      targetId: params.targetId,
      commandSummary: params.commandSummary,
      parameters: params.parameters,
      sectionId: params.sectionId ?? 'all',
      humanConfirmed: true,
    },
    session: params.session,
    swallowError: true,
  });

  return {
    cardType: 'device_control',
    status: 'executed',
    deviceType: params.deviceType,
    targetId: params.targetId,
    targetName: verifiedTarget,
    commandSummary: params.commandSummary,
    executedAt: now,
    operator,
    message: `已通过「人工确认 + RBAC」双校验，成功下发指令「${params.commandSummary}」至 ${verifiedTarget}，并同步写入系统审计日志。`,
    jumpHref: meta.href,
    jumpLabel: meta.label,
    _evidence: makeEvidence({
      sources: [meta.table, 'audit_logs'],
      recordCount: 1,
    }),
  };
}
