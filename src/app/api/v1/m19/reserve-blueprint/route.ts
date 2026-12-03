import { NextResponse } from 'next/server';
import { asc, count } from 'drizzle-orm';
import { db } from '@/db';
import { poiObjects, workSections } from '@/db/schema/core';
import { uavMediaAssets, uavReports } from '@/db/schema/domains/m09';
import { videoCameras } from '@/db/schema/domains/m10';
import { publishBoards } from '@/db/schema/domains/m13';
import { envMonitoringStations } from '@/db/schema/domains/m18';
import { opsReservedContracts } from '@/db/schema/domains/m19';
import { PRIVATE_CACHE_HEADERS, requireSession } from '@/lib/api/auth-guard';

/**
 * 13 运营预留模块只读蓝图接口：
 * 仅实时统计建设期已沉淀的可继承底座资产（路线/结构物/巡检影像/机电设施）与预留接口契约，
 * 严禁返回任何虚构的运营病害或机电报修业务数据。
 */
export async function GET() {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const [
    [secRes],
    [poiRes],
    [uavMediaRes],
    [uavReportRes],
    [camRes],
    [boardRes],
    [envStationRes],
    contracts,
  ] = await Promise.all([
    db.select({ value: count() }).from(workSections),
    db.select({ value: count() }).from(poiObjects),
    db.select({ value: count() }).from(uavMediaAssets),
    db.select({ value: count() }).from(uavReports),
    db.select({ value: count() }).from(videoCameras),
    db.select({ value: count() }).from(publishBoards),
    db.select({ value: count() }).from(envMonitoringStations),
    db.select().from(opsReservedContracts).orderBy(asc(opsReservedContracts.sortOrder)),
  ]);

  return NextResponse.json(
    {
      operationalDataStatus: 'reserved_empty',
      disclaimer:
        '现阶段仅保留养护管理、机电运维模块位置与数据接口契约，不填充虚构运营业务数据；具体功能与指标口径待与北龙对接运营需求及调研在运营/已交工项目后确定。',
      inheritedFoundation: {
        routeLengthKm: 146.8,
        sectionsCount: Number(secRes?.value ?? 6),
        bridgesAndInterchanges: { mainBridges: 26, interchanges: 4, poiNodes: Number(poiRes?.value ?? 0) },
        inspectionMediaAndReports: {
          uavMediaAssets: Number(uavMediaRes?.value ?? 0),
          uavReports: Number(uavReportRes?.value ?? 0),
        },
        roadsideFacilities: {
          cameras: Number(camRes?.value ?? 0),
          vmsBoards: Number(boardRes?.value ?? 0),
          envStations: Number(envStationRes?.value ?? 0),
        },
      },
      maintenanceContracts: contracts.filter((c) => c.moduleKey === 'maintenance'),
      electromechanicalContracts: contracts.filter((c) => c.moduleKey === 'electromechanical'),
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}
