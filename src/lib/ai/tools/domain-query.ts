import { asc, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  blacksoilIssues,
  blacksoilParcels,
  envInspectionIssues,
  envMonitoringStations,
  envWeatherWarnings,
  machineEquipment,
  machineKeyArchives,
  materialInventoryItems,
  materialReports,
  measureContracts,
  measureRecords,
  opsReservedContracts,
  poiObjects,
  progressCategoryStats,
  progressDetailItems,
  publishBoards,
  publishOrders,
  qualityIssues,
  qualitySectionMetrics,
  safetyAiAlerts,
  safetyHazards,
  speedPilotSegments,
  speedStrategies,
  staffMembers,
  staffOrganizations,
  trafficDiversionSchemes,
  trafficLosRecords,
  uavFleet,
  uavHazardClues,
  uavMediaAssets,
  uavTasks,
  videoCameras,
  videoPlaybackAlarms,
  workSections,
} from '@/db/schema';
import { resolveSafeRoute } from '@/lib/ai/route-catalog';
import { getSectionLabel, makeEvidence } from '@/lib/ai/tools/helpers';
import type { DomainDataCard, NavigationCard } from '@/lib/ai/types';

export type QueryDomainKey =
  | 'progress'
  | 'quality'
  | 'safety'
  | 'environment'
  | 'staff'
  | 'machine'
  | 'material'
  | 'measure'
  | 'uav'
  | 'video'
  | 'speed'
  | 'publish'
  | 'traffic'
  | 'blacksoil'
  | 'operations';

export async function runQueryDomainData(params: {
  domain: QueryDomainKey;
  sectionId?: string;
  keyword?: string;
  onlyAbnormal?: boolean;
}): Promise<DomainDataCard> {
  const secId = params.sectionId && params.sectionId !== 'all' ? params.sectionId : 'all';
  const scopeLabel = getSectionLabel(secId);
  const kw = (params.keyword ?? '').trim().toLowerCase();
  const filterByKw = <T extends Record<string, unknown>>(list: T[], fields: (keyof T)[]) => {
    if (!kw) return list;
    return list.filter((item) =>
      fields.some((f) => String(item[f] ?? '').toLowerCase().includes(kw))
    );
  };

  switch (params.domain) {
    case 'progress': {
      const [cats, details] = await Promise.all([
        db
          .select()
          .from(progressCategoryStats)
          .where(eq(progressCategoryStats.sectionId, secId))
          .orderBy(asc(progressCategoryStats.sortOrder)),
        secId === 'all'
          ? db.select().from(progressDetailItems).orderBy(asc(progressDetailItems.sortOrder))
          : db
              .select()
              .from(progressDetailItems)
              .where(eq(progressDetailItems.sectionId, secId))
              .orderBy(asc(progressDetailItems.sortOrder)),
      ]);
      const latestCats = cats.filter((c) => c.period === '2026-11');
      const filtered = filterByKw(details, ['objectName', 'category', 'subItem', 'sectionName']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'progress',
        domainLabel: '进度管理',
        scopeLabel,
        summary: `已查询 ${scopeLabel} 2026-11 周期分类工程量（${latestCats.length} 项）及明细台账（${details.length} 条）。`,
        kpis: latestCats.slice(0, 4).map((c) => ({
          label: c.categoryName,
          value: `${c.pct.toFixed(1)}%`,
          tone: c.pct >= 70 ? 'ok' : c.pct >= 45 ? 'info' : 'warn',
        })),
        rows: filtered.map((d) => ({
          id: d.id,
          title: `${d.sectionName} · ${d.objectName}（${d.subItem}）`,
          meta: `累计 ${d.cumQty} / 总量 ${d.totalQty} ${d.unit} · 截止 ${d.dueDate}`,
          status: `${d.pct}%`,
          tone: d.pct >= 75 ? 'ok' : d.pct >= 50 ? 'info' : 'warn',
        })),
        jumpHref: '/progress/overview',
        jumpLabel: '打开进度管理总览',
        _evidence: makeEvidence({
          sources: ['progress_category_stats', 'progress_detail_items'],
          period: '2026-11',
          recordCount: latestCats.length + details.length,
        }),
      };
    }

    case 'quality': {
      const [metrics, issues] = await Promise.all([
        secId === 'all'
          ? db.select().from(qualitySectionMetrics).orderBy(asc(qualitySectionMetrics.sortOrder))
          : db.select().from(qualitySectionMetrics).where(eq(qualitySectionMetrics.sectionId, secId)),
        secId === 'all'
          ? db.select().from(qualityIssues).orderBy(asc(qualityIssues.sortOrder))
          : db
              .select()
              .from(qualityIssues)
              .where(eq(qualityIssues.sectionId, secId))
              .orderBy(asc(qualityIssues.sortOrder)),
      ]);
      const avgQuality =
        metrics.length > 0
          ? metrics.reduce((a, b) => a + b.qualityRate, 0) / metrics.length
          : 0;
      const filtered = filterByKw(
        params.onlyAbnormal ? issues.filter((i) => !i.status.includes('闭环') && !i.status.includes('销')) : issues,
        ['title', 'section', 'issueType', 'description']
      ).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'quality',
        domainLabel: '质量管理',
        scopeLabel,
        summary: `已查询 ${scopeLabel} 质量指标（平均合格率 ${avgQuality.toFixed(1)}%）与质量预警台账（${issues.length} 条）。`,
        kpis: [
          { label: '综合质量合格率', value: `${avgQuality.toFixed(1)}%`, tone: avgQuality >= 98 ? 'ok' : 'warn' },
          { label: '试验检测批次', value: `${metrics.reduce((a, b) => a + b.labBatches, 0)} 批`, tone: 'info' },
          { label: '预制箱梁总量', value: `${metrics.reduce((a, b) => a + b.beams, 0)} 片`, tone: 'info' },
          { label: '质量预警条目', value: `${issues.length} 条`, tone: issues.length > 0 ? 'warn' : 'ok' },
        ],
        rows: filtered.map((it) => ({
          id: it.id,
          title: `${it.section} · ${it.title}`,
          meta: `${it.issueType} · 整改期限 ${it.deadline} · ${it.unit}`,
          status: it.status,
          tone: it.status.includes('闭环') || it.status.includes('完成') ? 'ok' : 'warn',
        })),
        jumpHref: '/quality/overview',
        jumpLabel: '打开质量管理总览',
        _evidence: makeEvidence({
          sources: ['quality_section_metrics', 'quality_issues'],
          recordCount: metrics.length + issues.length,
        }),
      };
    }

    case 'safety': {
      const [hazards, alerts] = await Promise.all([
        secId === 'all'
          ? db.select().from(safetyHazards).orderBy(asc(safetyHazards.sortOrder))
          : db
              .select()
              .from(safetyHazards)
              .where(eq(safetyHazards.sectionId, secId))
              .orderBy(asc(safetyHazards.sortOrder)),
        secId === 'all'
          ? db.select().from(safetyAiAlerts).orderBy(asc(safetyAiAlerts.sortOrder))
          : db
              .select()
              .from(safetyAiAlerts)
              .where(eq(safetyAiAlerts.sectionId, secId))
              .orderBy(asc(safetyAiAlerts.sortOrder)),
      ]);
      const openHazards = hazards.filter((h) => h.status !== '已销项');
      const overdueCount = hazards.filter((h) => h.overdue).length;
      const pendingAi = alerts.filter((a) => a.status === '待核实').length;
      const list = params.onlyAbnormal ? openHazards : hazards;
      const filtered = filterByKw(list, ['description', 'location', 'category', 'owner']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'safety',
        domainLabel: '安全管理',
        scopeLabel,
        summary: `${scopeLabel} 共有安全隐患 ${hazards.length} 条（未销项 ${openHazards.length} 条，超期 ${overdueCount} 条），视频 AI 待核实告警 ${pendingAi} 条。`,
        kpis: [
          { label: '隐患总数', value: `${hazards.length} 条`, tone: 'info' },
          { label: '未销项隐患', value: `${openHazards.length} 条`, tone: openHazards.length > 0 ? 'warn' : 'ok' },
          { label: '超期未闭环', value: `${overdueCount} 条`, tone: overdueCount > 0 ? 'danger' : 'ok' },
          { label: '待核实AI告警', value: `${pendingAi} 条`, tone: pendingAi > 0 ? 'warn' : 'ok' },
        ],
        rows: filtered.map((h) => ({
          id: h.id,
          title: `${h.location} · ${h.description}`,
          meta: `${h.category} · 责任人 ${h.owner} · 期限 ${h.dueDate}`,
          status: h.overdue ? `${h.status}(超期)` : h.status,
          tone: h.overdue ? 'danger' : h.status === '已销项' ? 'ok' : 'warn',
        })),
        jumpHref: '/safety/ledger',
        jumpLabel: '打开安全隐患台账',
        _evidence: makeEvidence({
          sources: ['safety_hazards', 'safety_ai_alerts'],
          recordCount: hazards.length + alerts.length,
        }),
      };
    }

    case 'environment': {
      const [stations, warnings, inspections] = await Promise.all([
        secId === 'all'
          ? db.select().from(envMonitoringStations).orderBy(asc(envMonitoringStations.sortOrder))
          : db
              .select()
              .from(envMonitoringStations)
              .where(eq(envMonitoringStations.sectionId, secId))
              .orderBy(asc(envMonitoringStations.sortOrder)),
        db.select().from(envWeatherWarnings).orderBy(asc(envWeatherWarnings.sortOrder)),
        secId === 'all'
          ? db.select().from(envInspectionIssues).orderBy(asc(envInspectionIssues.sortOrder))
          : db
              .select()
              .from(envInspectionIssues)
              .where(eq(envInspectionIssues.sectionId, secId))
              .orderBy(asc(envInspectionIssues.sortOrder)),
      ]);
      const activeWarnings = warnings.filter((w) => w.status === '生效中');
      const filtered = filterByKw(stations, ['name', 'facilityName', 'stake', 'sectionName']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'environment',
        domainLabel: '环境监测',
        scopeLabel,
        summary: `已查询 ${scopeLabel} 环境测点 ${stations.length} 座、生效中灾害天气预警 ${activeWarnings.length} 条、核查整改单 ${inspections.length} 条。`,
        kpis: [
          { label: '监测站点数', value: `${stations.length} 座`, tone: 'info' },
          { label: '超限站点', value: `${stations.filter((s) => s.status === '超限').length} 座`, tone: stations.some((s) => s.status === '超限') ? 'danger' : 'ok' },
          { label: '生效天气预警', value: `${activeWarnings.length} 条`, tone: activeWarnings.length > 0 ? 'warn' : 'ok' },
          { label: '核查整改单', value: `${inspections.length} 条`, tone: 'info' },
        ],
        rows: filtered.map((s) => ({
          id: s.id,
          title: `${s.sectionName} · ${s.name}（${s.facilityName}）`,
          meta: `${s.stake} · 近1h降雨 ${s.hourRainMm ?? 0} mm · 气温 ${s.tempC ?? '--'}℃`,
          status: s.status,
          tone: s.status === '超限' ? 'danger' : s.status === '在线' ? 'ok' : 'warn',
        })),
        jumpHref: '/environment/weather',
        jumpLabel: '进入天气汇报与环境监测',
        _evidence: makeEvidence({
          sources: ['env_monitoring_stations', 'env_weather_warnings', 'env_inspection_issues'],
          recordCount: stations.length + warnings.length + inspections.length,
        }),
      };
    }

    case 'material': {
      const [inv, reports] = await Promise.all([
        secId === 'all'
          ? db
              .select()
              .from(materialInventoryItems)
              .where(eq(materialInventoryItems.period, '2026年11月'))
              .orderBy(asc(materialInventoryItems.sortOrder))
          : db
              .select()
              .from(materialInventoryItems)
              .where(eq(materialInventoryItems.sectionId, secId))
              .orderBy(asc(materialInventoryItems.sortOrder)),
        secId === 'all'
          ? db.select().from(materialReports).orderBy(asc(materialReports.sortOrder))
          : db
              .select()
              .from(materialReports)
              .where(eq(materialReports.sectionId, secId))
              .orderBy(asc(materialReports.sortOrder)),
      ]);
      const inv11 = inv.filter((i) => i.period === '2026年11月');
      const totalGap = inv11.reduce((a, b) => a + b.gapQty, 0);
      const totalQuarantine = inv11.reduce((a, b) => a + b.quarantineQty, 0);
      const list = params.onlyAbnormal ? inv11.filter((i) => i.gapQty > 0 || i.quarantineQty > 0) : inv11;
      const filtered = filterByKw(list, ['material', 'yardName', 'spec', 'status']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'material',
        domainLabel: '全周期备料管理',
        scopeLabel,
        summary: `2026年11月 ${scopeLabel} 备料台账 ${inv11.length} 项，累计缺口 ${totalGap} 吨/单位，隔离待处置 ${totalQuarantine}，待确认报表 ${reports.filter((r) => r.confirmStatus === '待确认').length} 份。`,
        kpis: [
          { label: '材料台账项', value: `${inv11.length} 项`, tone: 'info' },
          { label: '累计缺口量', value: `${totalGap}`, tone: totalGap > 0 ? 'warn' : 'ok' },
          { label: '隔离数量', value: `${totalQuarantine}`, tone: totalQuarantine > 0 ? 'danger' : 'ok' },
          { label: '待确认日报', value: `${reports.filter((r) => r.confirmStatus === '待确认').length} 份`, tone: 'warn' },
        ],
        rows: filtered.map((m) => ({
          id: m.id,
          title: `${m.yardName} · ${m.material}（${m.spec}）`,
          meta: `计划 ${m.planQty} · 可用 ${m.usableQty} · 隔离 ${m.quarantineQty} · 缺口 ${m.gapQty}`,
          status: m.status,
          tone: m.gapQty > 0 || m.quarantineQty > 0 ? 'warn' : 'ok',
        })),
        jumpHref: '/lifecycle/material-overview',
        jumpLabel: '进入全周期·备料总览',
        _evidence: makeEvidence({
          sources: ['material_inventory_items', 'material_reports'],
          period: '2026年11月',
          recordCount: inv11.length + reports.length,
        }),
      };
    }

    case 'measure': {
      const [contracts, records] = await Promise.all([
        secId === 'all'
          ? db.select().from(measureContracts).orderBy(asc(measureContracts.sortOrder))
          : db.select().from(measureContracts).where(eq(measureContracts.sectionId, secId)),
        secId === 'all'
          ? db.select().from(measureRecords).orderBy(asc(measureRecords.sortOrder))
          : db
              .select()
              .from(measureRecords)
              .where(eq(measureRecords.sectionId, secId))
              .orderBy(asc(measureRecords.sortOrder)),
      ]);
      const sumBase = contracts.reduce((a, b) => a + b.cumBaseAmount, 0);
      const sumPaid = contracts.reduce((a, b) => a + b.paidReturnAmount, 0);
      const unreturnedCount = records.filter((r) => r.payStatus === '未回传').length;
      const filtered = filterByKw(records, ['workItem', 'sectionName', 'contractCode', 'status']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'measure',
        domainLabel: '计量管理',
        scopeLabel,
        summary: `${scopeLabel} 累计计量 ${sumBase.toFixed(1)} 万元，已回传支付 ${sumPaid.toFixed(1)} 万元（${unreturnedCount} 条单据外部支付状态未回传）。`,
        kpis: [
          { label: '累计计量金额', value: `${sumBase.toFixed(1)} 万元`, tone: 'info' },
          { label: '已支付回传', value: `${sumPaid.toFixed(1)} 万元`, tone: 'ok' },
          { label: '计量单据数', value: `${records.length} 笔`, tone: 'info' },
          { label: '支付未回传', value: `${unreturnedCount} 笔`, tone: unreturnedCount > 0 ? 'warn' : 'ok' },
        ],
        rows: filtered.map((r) => ({
          id: r.id,
          title: `${r.sectionName} · ${r.workItem}`,
          meta: `${r.period} · 金额 ${r.amount} 万元 · 审核人 ${r.reviewer}`,
          status: `${r.status} / ${r.payStatus}`,
          tone: r.payStatus === '已支付' ? 'ok' : r.payStatus === '未回传' ? 'info' : 'warn',
        })),
        jumpHref: '/progress/measure-overview',
        jumpLabel: '进入进度管理·计量总览',
        _evidence: makeEvidence({
          sources: ['measure_contracts', 'measure_records'],
          recordCount: contracts.length + records.length,
          coverage: unreturnedCount > 0 ? 'partial' : 'connected',
          missingNote: unreturnedCount > 0 ? '部分合同段外部财务支付流水尚未回传，已按“未回传”如实标注' : undefined,
        }),
      };
    }

    case 'uav': {
      const [fleet, tasks, clues] = await Promise.all([
        secId === 'all'
          ? db.select().from(uavFleet).orderBy(asc(uavFleet.sortOrder))
          : db.select().from(uavFleet).where(eq(uavFleet.sectionId, secId)),
        secId === 'all'
          ? db.select().from(uavTasks).orderBy(asc(uavTasks.sortOrder))
          : db.select().from(uavTasks).where(eq(uavTasks.sectionId, secId)),
        secId === 'all'
          ? db.select().from(uavHazardClues).orderBy(asc(uavHazardClues.sortOrder))
          : db.select().from(uavHazardClues).where(eq(uavHazardClues.sectionId, secId)),
      ]);
      const filtered = filterByKw(tasks, ['name', 'target', 'scene', 'status']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'uav',
        domainLabel: '无人机巡检',
        scopeLabel,
        summary: `${scopeLabel} 机队 ${fleet.length} 架，巡检任务 ${tasks.length} 项，识别隐患线索 ${clues.length} 条。`,
        kpis: [
          { label: '在编无人机', value: `${fleet.length} 架`, tone: 'info' },
          { label: '执行中/待执行', value: `${tasks.filter((t) => t.status !== '已完成').length} 项`, tone: 'warn' },
          { label: '待核查线索', value: `${clues.filter((c) => c.status === '待核查').length} 条`, tone: 'warn' },
        ],
        rows: filtered.map((t) => ({
          id: t.id,
          title: `${t.name}（${t.target}）`,
          meta: `${t.uav} · ${t.hangar} · 航线 ${t.routeCode} · 计划 ${t.shortTime}`,
          status: t.status,
          tone: t.status === '已完成' ? 'ok' : t.status === '执行中' ? 'info' : 'warn',
        })),
        jumpHref: '/safety/uav-overview',
        jumpLabel: '进入安全管理·无人机巡检',
        _evidence: makeEvidence({
          sources: ['uav_fleet', 'uav_tasks', 'uav_hazard_clues'],
          recordCount: fleet.length + tasks.length + clues.length,
        }),
      };
    }

    case 'video': {
      const [cams, alarms] = await Promise.all([
        secId === 'all'
          ? db.select().from(videoCameras).orderBy(asc(videoCameras.sortOrder))
          : db.select().from(videoCameras).where(eq(videoCameras.sectionId, secId)),
        db.select().from(videoPlaybackAlarms).orderBy(asc(videoPlaybackAlarms.sortOrder)),
      ]);
      const list = params.onlyAbnormal ? cams.filter((c) => c.status !== '在线') : cams;
      const filtered = filterByKw(list, ['name', 'location', 'siteType', 'sectionName']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'video',
        domainLabel: '视频监控',
        scopeLabel,
        summary: `${scopeLabel} 接入摄像机 ${cams.length} 路（在线 ${cams.filter((c) => c.status === '在线').length} 路），关联回放告警 ${alarms.length} 条。`,
        kpis: [
          { label: '摄像机总数', value: `${cams.length} 路`, tone: 'info' },
          { label: '在线正常', value: `${cams.filter((c) => c.status === '在线').length} 路`, tone: 'ok' },
          { label: '异常/离线', value: `${cams.filter((c) => c.status !== '在线').length} 路`, tone: cams.some((c) => c.status !== '在线') ? 'warn' : 'ok' },
        ],
        rows: filtered.map((c) => ({
          id: c.id,
          title: `${c.sectionName} · ${c.name}`,
          meta: `${c.stake} · ${c.siteType} · ${c.resolution}`,
          status: c.status,
          tone: c.status === '在线' ? 'ok' : 'danger',
        })),
        jumpHref: '/safety/video-directory',
        jumpLabel: '进入安全管理·视频监控',
        _evidence: makeEvidence({
          sources: ['video_cameras', 'video_playback_alarms'],
          recordCount: cams.length + alarms.length,
        }),
      };
    }

    case 'staff': {
      const [orgs, members] = await Promise.all([
        secId === 'all'
          ? db.select().from(staffOrganizations).orderBy(asc(staffOrganizations.sortOrder))
          : db.select().from(staffOrganizations).where(eq(staffOrganizations.sectionId, secId)),
        secId === 'all'
          ? db.select().from(staffMembers).orderBy(asc(staffMembers.sortOrder))
          : db.select().from(staffMembers).where(eq(staffMembers.sectionId, secId)),
      ]);
      const filtered = filterByKw(members, ['name', 'role', 'duty', 'status']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'staff',
        domainLabel: '人员管理',
        scopeLabel,
        summary: `${scopeLabel} 参建组织 ${orgs.length} 家，在册人员记录 ${members.length} 人（在岗 ${members.filter((m) => m.status === '在岗').length} 人）。`,
        kpis: [
          { label: '参建组织', value: `${orgs.length} 家`, tone: 'info' },
          { label: '台账人员', value: `${members.length} 人`, tone: 'info' },
          { label: '当前在岗', value: `${members.filter((m) => m.status === '在岗').length} 人`, tone: 'ok' },
        ],
        rows: filtered.map((m) => ({
          id: m.id,
          title: `${m.name} · ${m.role}`,
          meta: `${m.duty} · 证书 ${m.cert}`,
          status: m.status,
          tone: m.status === '在岗' ? 'ok' : 'warn',
        })),
        jumpHref: '/lifecycle/org',
        jumpLabel: '进入全周期·组织与人员',
        _evidence: makeEvidence({
          sources: ['staff_organizations', 'staff_members'],
          recordCount: orgs.length + members.length,
        }),
      };
    }

    case 'machine': {
      const [equips, archives] = await Promise.all([
        secId === 'all'
          ? db.select().from(machineEquipment).orderBy(asc(machineEquipment.sortOrder))
          : db.select().from(machineEquipment).where(eq(machineEquipment.sectionId, secId)),
        db.select().from(machineKeyArchives).orderBy(asc(machineKeyArchives.keyOrder)),
      ]);
      const filtered = filterByKw(equips, ['name', 'type', 'sectionName', 'location']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'machine',
        domainLabel: '机械管理',
        scopeLabel,
        summary: `${scopeLabel} 登记机械设备 ${equips.length} 台（在场 ${equips.filter((e) => e.entryStatus === '在场').length} 台），重点特种设备档案 ${archives.length} 份。`,
        kpis: [
          { label: '设备总数', value: `${equips.length} 台`, tone: 'info' },
          { label: '在场设备', value: `${equips.filter((e) => e.entryStatus === '在场').length} 台`, tone: 'ok' },
          { label: '资料待补录', value: `${archives.filter((a) => a.missingDocs).length} 台`, tone: archives.some((a) => a.missingDocs) ? 'warn' : 'ok' },
        ],
        rows: filtered.map((e) => ({
          id: e.code,
          title: `${e.sectionName} · ${e.name}（${e.code}）`,
          meta: `${e.type} · ${e.model} · 操作员 ${e.operator}`,
          status: `${e.entryStatus}/${e.useStatus}`,
          tone: e.useStatus === '在用' ? 'ok' : 'info',
        })),
        jumpHref: '/lifecycle/equipment',
        jumpLabel: '进入全周期·机械设备台账',
        _evidence: makeEvidence({
          sources: ['machine_equipment', 'machine_key_archives'],
          recordCount: equips.length + archives.length,
        }),
      };
    }

    case 'speed': {
      const [segs, strats] = await Promise.all([
        db.select().from(speedPilotSegments).orderBy(asc(speedPilotSegments.sortOrder)),
        db.select().from(speedStrategies).orderBy(asc(speedStrategies.sortOrder)),
      ]);
      const filtered = filterByKw(strats, ['segName', 'currentMode', 'auditStatus', 'vmsMessage']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'speed',
        domainLabel: '智慧提速',
        scopeLabel,
        summary: `全线智慧提速试点区段 ${segs.length} 段，当前策略台账 ${strats.length} 条（待审核 ${strats.filter((s) => s.auditStatus === '待审核').length} 条）。`,
        kpis: [
          { label: '试点区段', value: `${segs.length} 段`, tone: 'info' },
          { label: '待审核策略', value: `${strats.filter((s) => s.auditStatus === '待审核').length} 条`, tone: 'warn' },
        ],
        rows: filtered.map((s) => ({
          id: s.segId,
          title: `${s.segName}（内 ${s.suggestInner}/外 ${s.suggestOuter} km/h）`,
          meta: `${s.currentMode} · ${s.triggerScene}`,
          status: s.auditStatus,
          tone: s.auditStatus === '已审核' ? 'ok' : 'warn',
        })),
        jumpHref: '/speed/strategy',
        jumpLabel: '打开速度策略管理',
        _evidence: makeEvidence({
          sources: ['speed_pilot_segments', 'speed_strategies'],
          recordCount: segs.length + strats.length,
        }),
      };
    }

    case 'publish': {
      const [boards, orders] = await Promise.all([
        secId === 'all'
          ? db.select().from(publishBoards).orderBy(asc(publishBoards.sortOrder))
          : db.select().from(publishBoards).where(eq(publishBoards.sectionId, secId)),
        db.select().from(publishOrders).orderBy(desc(publishOrders.fullTime)),
      ]);
      const filtered = filterByKw(orders, ['title', 'groupLabel', 'status', 'line1']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'publish',
        domainLabel: '信息发布',
        scopeLabel,
        summary: `${scopeLabel} 情报板设备 ${boards.length} 块（在线 ${boards.filter((b) => b.online).length} 块），信息发布单 ${orders.length} 份。`,
        kpis: [
          { label: '情报板设备', value: `${boards.length} 块`, tone: 'info' },
          { label: '在线设备', value: `${boards.filter((b) => b.online).length} 块`, tone: 'ok' },
          { label: '待审核/授权', value: `${orders.filter((o) => o.status !== '已下发' && o.status !== '已撤销').length} 单`, tone: 'warn' },
        ],
        rows: filtered.map((o) => ({
          id: o.id,
          title: `${o.title}（${o.groupLabel}）`,
          meta: `${o.line1} ${o.line2} · ${o.scheduleTime}`,
          status: o.status,
          tone: o.status === '已下发' ? 'ok' : 'warn',
        })),
        jumpHref: '/publish/overview',
        jumpLabel: '打开信息发布总览',
        _evidence: makeEvidence({
          sources: ['publish_boards', 'publish_orders'],
          recordCount: boards.length + orders.length,
        }),
      };
    }

    case 'traffic': {
      const [schemes, los] = await Promise.all([
        secId === 'all'
          ? db.select().from(trafficDiversionSchemes).orderBy(asc(trafficDiversionSchemes.sortOrder))
          : db.select().from(trafficDiversionSchemes).where(eq(trafficDiversionSchemes.sectionId, secId)),
        secId === 'all'
          ? db.select().from(trafficLosRecords).orderBy(asc(trafficLosRecords.sortOrder))
          : db.select().from(trafficLosRecords).where(eq(trafficLosRecords.sectionId, secId)),
      ]);
      const filtered = filterByKw(schemes, ['sectionName', 'stageFullName', 'stakeRange', 'executionStatus']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'traffic',
        domainLabel: '施工保通管理',
        scopeLabel,
        summary: `${scopeLabel} 施工保通方案 ${schemes.length} 套，服务水平研判点 ${los.length} 处。`,
        kpis: [
          { label: '导改方案', value: `${schemes.length} 套`, tone: 'info' },
          { label: '当前执行中', value: `${schemes.filter((s) => s.executionStatus === '当前执行').length} 套`, tone: 'ok' },
          { label: '拥挤/拥堵断面', value: `${los.filter((l) => l.losLevel !== '畅通').length} 处`, tone: los.some((l) => l.losLevel !== '畅通') ? 'warn' : 'ok' },
        ],
        rows: filtered.map((s) => ({
          id: s.id,
          title: `${s.sectionName} · ${s.stageFullName}`,
          meta: `${s.stakeRange} · ${s.closureType} · ${s.trafficArrangement}`,
          status: s.executionStatus,
          tone: s.executionStatus === '当前执行' ? 'ok' : 'info',
        })),
        jumpHref: '/traffic/scheme',
        jumpLabel: '打开施工保通管理',
        _evidence: makeEvidence({
          sources: ['traffic_diversion_schemes', 'traffic_los_records'],
          recordCount: schemes.length + los.length,
        }),
      };
    }

    case 'blacksoil': {
      const [parcels, issues] = await Promise.all([
        secId === 'all'
          ? db.select().from(blacksoilParcels).orderBy(asc(blacksoilParcels.sortOrder))
          : db.select().from(blacksoilParcels).where(eq(blacksoilParcels.sectionId, secId)),
        secId === 'all'
          ? db.select().from(blacksoilIssues).orderBy(asc(blacksoilIssues.sortOrder))
          : db.select().from(blacksoilIssues).where(eq(blacksoilIssues.sectionId, secId)),
      ]);
      const filtered = filterByKw(parcels, ['name', 'stake', 'landType', 'sectionName']).slice(0, 6);
      return {
        cardType: 'domain_data',
        domain: 'blacksoil',
        domainLabel: '黑土地保护',
        scopeLabel,
        summary: `${scopeLabel} 监测黑土地地块 ${parcels.length} 块（达标 ${parcels.filter((p) => p.complianceStatus === '已达标').length} 块），核查整改线索 ${issues.length} 条。`,
        kpis: [
          { label: '监测地块数', value: `${parcels.length} 块`, tone: 'info' },
          { label: '达标地块', value: `${parcels.filter((p) => p.complianceStatus === '已达标').length} 块`, tone: 'ok' },
          { label: '核查整改项', value: `${issues.length} 条`, tone: issues.some((i) => i.status !== '已销项') ? 'warn' : 'ok' },
        ],
        rows: filtered.map((p) => ({
          id: p.id,
          title: `${p.sectionName} · ${p.name}（${p.stake}）`,
          meta: `${p.landType} · 面积 ${p.areaHa} ha · 表土 ${p.topsoilThicknessCm} cm`,
          status: p.complianceStatus,
          tone: p.complianceStatus === '已达标' ? 'ok' : 'warn',
        })),
        jumpHref: '/environment/parcels',
        jumpLabel: '查看地块与遥感影像对比',
        _evidence: makeEvidence({
          sources: ['blacksoil_parcels', 'blacksoil_issues'],
          recordCount: parcels.length + issues.length,
        }),
      };
    }

    case 'operations': {
      const [contracts, pois, uavMedias, cams, boards, envStations] = await Promise.all([
        db.select().from(opsReservedContracts).orderBy(asc(opsReservedContracts.sortOrder)),
        db.select().from(poiObjects),
        db.select().from(uavMediaAssets),
        db.select().from(videoCameras),
        db.select().from(publishBoards),
        db.select().from(envMonitoringStations),
      ]);
      return {
        cardType: 'domain_data',
        domain: 'operations',
        domainLabel: '运营预留模块（建管运一体）',
        scopeLabel: '全线建设期继承底座',
        summary:
          '【零虚构运营数据声明】当前处于建设期向运营期衔接阶段，「养护管理」与「机电运维」仅预留模块入口、继承底座与北龙建养对接接口，不虚构任何运营病害、养护作业或机电报修业务数据。',
        kpis: [
          { label: '继承路线/结构物', value: `146.8km / ${pois.length}处`, tone: 'info' },
          { label: '继承巡检影像', value: `${uavMedias.length} 份`, tone: 'ok' },
          { label: '沿线机电底座', value: `${cams.length}路视频 / ${boards.length}板 / ${envStations.length}测站`, tone: 'info' },
          { label: '运营病害/报修数据', value: '— (未接入·不虚构)', tone: 'warn' },
        ],
        rows: contracts.slice(0, 6).map((c) => ({
          id: c.id,
          title: `${c.moduleKey === 'maintenance' ? '养护管理' : '机电运维'} · ${c.slotTitle}`,
          meta: `预留接口 ${c.endpointPath} · 继承 ${c.inheritedSources.join('、')}`,
          status: c.partnerStatus,
          tone: 'info',
        })),
        jumpHref: '/operations/maintenance',
        jumpLabel: '查看 13 运营预留模块框架',
        _evidence: makeEvidence({
          sources: ['ops_reserved_contracts', 'poi_objects', 'uav_media_assets', 'video_cameras'],
          recordCount: contracts.length,
          coverage: 'unconnected',
          missingNote: '运营期业务数据暂未接入，待与北龙对接运营需求并调研在运营/已交工项目后填充，严禁虚构运营记录。',
        }),
      };
    }
  }
}

export function runResolvePlatformRoute(params: {
  moduleOrQuery: string;
  subPageId?: string;
  reason?: string;
}): NavigationCard {
  const resolved =
    resolveSafeRoute(params.moduleOrQuery, params.subPageId) ??
    resolveSafeRoute('home', 'overview')!;

  return {
    cardType: 'navigation',
    href: resolved.href,
    moduleId: resolved.moduleId,
    moduleName: resolved.moduleName,
    subPageId: resolved.subPageId,
    subPageName: resolved.subPageName,
    label: `${resolved.moduleName} · ${resolved.subPageName}`,
    reason: params.reason,
  };
}

export async function listWorkSectionsSummary() {
  return db.select().from(workSections).orderBy(asc(workSections.sortOrder));
}
