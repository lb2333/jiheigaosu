import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  envMonitoringStations,
  envWeatherWarnings,
  materialInventoryItems,
  measureContracts,
  poiObjects,
  progressDetailItems,
  qualityBeamRecords,
  qualityIssues,
  qualitySectionMetrics,
  safetyAiAlerts,
  safetyHazards,
  safetyRiskPoints,
  workSections,
} from '@/db/schema';
import { getSectionLabel, makeEvidence, resolveSectionIdFromText } from '@/lib/ai/tools/helpers';
import type { PanoramaCard, PanoramaDimension } from '@/lib/ai/types';

function detectPoiFromTarget(target: string): 'bridgeA' | 'beamYardA' | 'batchPlantA' | null {
  const t = target.toLowerCase();
  if (t.includes('桥梁') || t.includes('k34+280') || t.includes('bridgea')) return 'bridgeA';
  if (t.includes('梁场') || t.includes('k35+120') || t.includes('beamyarda')) return 'beamYardA';
  if (t.includes('拌合') || t.includes('k33+860') || t.includes('batchplanta')) return 'batchPlantA';
  return null;
}

function inferSectionFromStake(target: string): string | null {
  const m = target.match(/k(\d+)/i);
  if (!m) return null;
  const km = Number(m[1]);
  if (km < 25) return 'sec1';
  if (km < 49) return 'sec2';
  if (km < 73) return 'sec3';
  if (km < 96) return 'sec4';
  if (km < 122) return 'sec5';
  return 'sec6';
}

export async function runQueryObjectPanorama(params: {
  target: string;
}): Promise<PanoramaCard> {
  const raw = params.target.trim();
  const matchedPoiId = detectPoiFromTarget(raw);

  const [poiRows, allSections] = await Promise.all([
    matchedPoiId
      ? db.select().from(poiObjects).where(eq(poiObjects.id, matchedPoiId)).limit(1)
      : db.select().from(poiObjects),
    db.select().from(workSections).orderBy(asc(workSections.sortOrder)),
  ]);

  const poi =
    (matchedPoiId ? poiRows[0] : poiRows.find((p) => raw.includes(p.name) || raw.includes(p.stake))) ??
    null;

  let sectionId =
    poi?.sectionId ??
    resolveSectionIdFromText(raw);

  if (sectionId === 'all') {
    sectionId = inferSectionFromStake(raw) ?? 'sec2';
  }

  const section = allSections.find((s) => s.id === sectionId) ?? allSections[1] ?? allSections[0];
  const secId = section?.id ?? 'sec2';
  const secName = section?.name ?? getSectionLabel(secId);

  const [
    progDetails,
    qMetrics,
    qIssues,
    qBeams,
    sHazards,
    sRisks,
    sAlerts,
    mContract,
    matInv,
    envStations,
    envWarnings,
  ] = await Promise.all([
    db.select().from(progressDetailItems).where(eq(progressDetailItems.sectionId, secId)),
    db.select().from(qualitySectionMetrics).where(eq(qualitySectionMetrics.sectionId, secId)).limit(1),
    db.select().from(qualityIssues).where(eq(qualityIssues.sectionId, secId)),
    db.select().from(qualityBeamRecords).where(eq(qualityBeamRecords.sectionId, secId)),
    db.select().from(safetyHazards).where(eq(safetyHazards.sectionId, secId)),
    db.select().from(safetyRiskPoints).where(eq(safetyRiskPoints.sectionId, secId)),
    db.select().from(safetyAiAlerts).where(eq(safetyAiAlerts.sectionId, secId)),
    db.select().from(measureContracts).where(eq(measureContracts.sectionId, secId)).limit(1),
    db.select().from(materialInventoryItems).where(eq(materialInventoryItems.sectionId, secId)),
    db.select().from(envMonitoringStations).where(eq(envMonitoringStations.sectionId, secId)),
    db.select().from(envWeatherWarnings).orderBy(asc(envWeatherWarnings.sortOrder)),
  ]);

  const inv11 = matInv.filter((i) => i.period === '2026年11月');
  const openHazards = sHazards.filter((h) => h.status !== '已销项');
  const overdueHazards = sHazards.filter((h) => h.overdue);
  const openQIssues = qIssues.filter((i) => !i.status.includes('闭环') && !i.status.includes('完成'));
  const totalGap = inv11.reduce((a, b) => a + b.gapQty, 0);
  const totalQuarantine = inv11.reduce((a, b) => a + b.quarantineQty, 0);
  const secWarnings = envWarnings.filter(
    (w) => w.status === '生效中' && (w.sectionIds.includes(secId) || w.sectionLabel.includes(secName))
  );

  const pm = section?.progressMetrics ?? [0, 0, 0, 0];
  const qm = qMetrics[0];
  const mc = mContract[0];

  const dimensions: PanoramaDimension[] = [
    {
      key: 'progress',
      label: '工程进度',
      status: poi ? poi.metrics.progress : `桥梁 ${pm[1]}%`,
      tone: pm[1] >= 65 ? 'ok' : 'warn',
      headline: poi ? `${poi.name} · ${poi.stage}（${poi.metrics.beamsDone}）` : `路基 ${pm[0]}% · 桥梁 ${pm[1]}% · 路面 ${pm[2]}%`,
      detail: `关联分项台账 ${progDetails.length} 条；场站建设完成 ${pm[3]}%。`,
      href: '/progress/overview',
    },
    {
      key: 'quality',
      label: '质量管控',
      status: qm ? `${qm.qualityRate}%` : `${section?.qualityMetrics[0] ?? 99}%`,
      tone: openQIssues.length > 0 ? 'warn' : 'ok',
      headline: qm ? `试验合格率 ${qm.labPassRate}% · 预制梁 ${qm.beams} 片` : `质检正常推进`,
      detail: `预制梁记录 ${qBeams.length} 条，未闭环质量预警 ${openQIssues.length} 条。`,
      href: poi?.id === 'beamYardA' ? '/quality/beamYard' : '/quality/overview',
    },
    {
      key: 'safety',
      label: '安全与AI预警',
      status: overdueHazards.length > 0 ? `超期 ${overdueHazards.length}` : openHazards.length > 0 ? `待销项 ${openHazards.length}` : '受控',
      tone: overdueHazards.length > 0 ? 'danger' : openHazards.length > 0 ? 'warn' : 'ok',
      headline: `风险点 ${sRisks.length} 处 · 未闭环隐患 ${openHazards.length} 条`,
      detail: `视频 AI 待核实告警 ${sAlerts.filter((a) => a.status === '待核实').length} 条。`,
      href: '/safety/ledger',
    },
    {
      key: 'measure',
      label: '计量支付',
      status: mc ? (mc.payReturned ? '已回传' : '部分未回传') : '未匹配',
      tone: mc ? (mc.payReturned ? 'ok' : 'info') : 'warn',
      headline: mc ? `${mc.contractCode} · 累计计量 ${mc.cumBaseAmount.toFixed(1)} 万元` : '暂未匹配合同段计量主表',
      detail: mc ? `已回传支付 ${mc.paidReturnAmount.toFixed(1)} 万元 · 监理 ${mc.supervisor}。` : '请核对合同段映射。',
      href: '/progress/measure-sections',
    },
    {
      key: 'material',
      label: '备料保障',
      status: totalGap > 0 ? `缺口 ${totalGap}` : '充足',
      tone: totalQuarantine > 0 ? 'danger' : totalGap > 0 ? 'warn' : 'ok',
      headline: `2026年11月在库 ${inv11.length} 类 · 缺口 ${totalGap}`,
      detail: `隔离数量 ${totalQuarantine}，建议重点复核复检及不合格批次。`,
      href: '/lifecycle/material-overview',
    },
    {
      key: 'environment',
      label: '沿线环境',
      status: secWarnings.length > 0 ? `预警 ${secWarnings.length}` : '正常',
      tone: secWarnings.length > 0 ? 'danger' : 'ok',
      headline: `监测站 ${envStations.length} 座 · 生效天气预警 ${secWarnings.length} 条`,
      detail: envStations[0]
        ? `${envStations[0].name}（${envStations[0].stake}）近1h降雨 ${envStations[0].hourRainMm ?? 0} mm。`
        : '本工区暂无独立部署气象站。',
      href: '/environment/weather',
    },
  ];

  const targetLabel = poi ? `${poi.name}（${secName}）` : `${secName}工程全景`;
  const stake = poi ? poi.stake : section?.stakeRange ?? '';

  return {
    cardType: 'panorama',
    targetLabel,
    sectionId: secId,
    sectionName: secName,
    stake,
    summary: `已以「${targetLabel}（${stake}）」为主线完成进度、质量、安全、计量、备料、环境 6 维跨模块穿透联查。`,
    dimensions,
    cesiumTarget: poi
      ? { targetType: 'poi', targetId: poi.id, label: poi.name }
      : { targetType: 'section', targetId: secId, label: secName },
    _evidence: makeEvidence({
      sources: [
        'work_sections',
        'poi_objects',
        'progress_detail_items',
        'quality_section_metrics',
        'safety_hazards',
        'measure_contracts',
        'material_inventory_items',
        'env_monitoring_stations',
      ],
      period: '2026-11',
      recordCount:
        progDetails.length + qIssues.length + sHazards.length + inv11.length + envStations.length + 2,
    }),
  };
}
