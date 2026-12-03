import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  envWeatherWarnings,
  materialInventoryItems,
  progressPlanNodes,
  progressPlanTasks,
  qualityIssues,
  safetyAiAlerts,
  safetyHazards,
} from '@/db/schema';
import { getSectionLabel, makeEvidence } from '@/lib/ai/tools/helpers';
import type { SmartAlertItem, SmartAlertsCard } from '@/lib/ai/types';

export async function runAggregateSmartAlerts(params: {
  sectionId?: string;
  domain?: string;
}): Promise<SmartAlertsCard> {
  const secId = params.sectionId && params.sectionId !== 'all' ? params.sectionId : 'all';
  const scopeLabel = getSectionLabel(secId);

  const [tasks, nodes, hazards, aiAlerts, qIssues, matInv, weatherWarnings] = await Promise.all([
    secId === 'all'
      ? db.select().from(progressPlanTasks).orderBy(asc(progressPlanTasks.sortOrder))
      : db.select().from(progressPlanTasks).where(eq(progressPlanTasks.sectionId, secId)),
    secId === 'all'
      ? db.select().from(progressPlanNodes).orderBy(asc(progressPlanNodes.seq))
      : db.select().from(progressPlanNodes).where(eq(progressPlanNodes.sectionId, secId)),
    secId === 'all'
      ? db.select().from(safetyHazards).orderBy(asc(safetyHazards.sortOrder))
      : db.select().from(safetyHazards).where(eq(safetyHazards.sectionId, secId)),
    secId === 'all'
      ? db.select().from(safetyAiAlerts).orderBy(asc(safetyAiAlerts.sortOrder))
      : db.select().from(safetyAiAlerts).where(eq(safetyAiAlerts.sectionId, secId)),
    secId === 'all'
      ? db.select().from(qualityIssues).orderBy(asc(qualityIssues.sortOrder))
      : db.select().from(qualityIssues).where(eq(qualityIssues.sectionId, secId)),
    secId === 'all'
      ? db.select().from(materialInventoryItems).where(eq(materialInventoryItems.period, '2026年11月'))
      : db.select().from(materialInventoryItems).where(eq(materialInventoryItems.sectionId, secId)),
    db.select().from(envWeatherWarnings).orderBy(asc(envWeatherWarnings.sortOrder)),
  ]);

  const items: SmartAlertItem[] = [];

  for (const w of weatherWarnings.filter((x) => x.status === '生效中')) {
    if (secId !== 'all' && !w.sectionIds.includes(secId)) continue;
    items.push({
      id: w.id,
      level: '高',
      domain: '环境灾害预警',
      title: `${w.title}（${w.facilityLabel}）`,
      sectionName: w.sectionLabel,
      owner: '环境监测值守与工区安全部',
      dueDate: w.validPeriod,
      reason: `${w.triggerLabel} ${w.triggerVal}，已触发阈值 ${w.thresholdVal}（${w.extraLabel} ${w.extraVal}）。`,
      actionHref: '/environment/weather?tab=warnings',
      actionLabel: '处置天气预警',
    });
  }

  for (const h of hazards.filter((x) => x.status !== '已销项')) {
    items.push({
      id: h.id,
      level: h.overdue ? '高' : '中',
      domain: '安全隐患',
      title: `${h.location} · ${h.description}`,
      sectionName: getSectionLabel(h.sectionId),
      owner: h.owner,
      dueDate: h.dueDate,
      reason: h.overdue
        ? `已超期未销项（来源：${h.source}，状态：${h.status}），需立即督办闭环。`
        : `当前处于「${h.status}」（来源：${h.source}），${h.req || '请按整改要求限期落实'}。`,
      actionHref: '/safety/ledger',
      actionLabel: '前往隐患台账',
    });
  }

  for (const a of aiAlerts.filter((x) => x.status === '待核实')) {
    items.push({
      id: a.id,
      level: '高',
      domain: '视频AI告警',
      title: `${a.location} · ${a.event}`,
      sectionName: getSectionLabel(a.sectionId),
      owner: `${a.camera} 盯控专员`,
      dueDate: a.shortTime,
      reason: `算法「${a.algorithm}」抓拍异常（${a.timeWindow}），尚未人工核实确认。`,
      actionHref: '/safety/ai_alert',
      actionLabel: '核实AI告警',
    });
  }

  for (const q of qIssues.filter((x) => !x.status.includes('闭环') && !x.status.includes('销'))) {
    items.push({
      id: q.id,
      level: '中',
      domain: '质量预警',
      title: `${q.issueType} · ${q.title}`,
      sectionName: q.section,
      owner: q.unit,
      dueDate: q.deadline,
      reason: `${q.description}；当前处置：${q.measure || q.status}。`,
      actionHref: '/quality/issues',
      actionLabel: '处理质量预警',
    });
  }

  const inv11 = matInv.filter((m) => m.period === '2026年11月' && (m.gapQty > 0 || m.quarantineQty > 0));
  for (const m of inv11) {
    items.push({
      id: m.id,
      level: m.quarantineQty > 0 ? '高' : '中',
      domain: '备料缺口/隔离',
      title: `${m.yardName} · ${m.material}（${m.spec}）`,
      sectionName: getSectionLabel(m.sectionId),
      owner: `${m.yardName}材料主管`,
      dueDate: m.period,
      reason: `计划 ${m.planQty}、可用 ${m.usableQty}、缺口 ${m.gapQty}、隔离 ${m.quarantineQty}（状态：${m.status}）。`,
      actionHref: '/lifecycle/material-overview',
      actionLabel: '核查备料台账',
    });
  }

  for (const t of tasks.filter((x) => x.status.includes('滞后') || x.status.includes('预警') || x.actualMonthIdx < x.endMonthIdx - 0.5)) {
    items.push({
      id: t.id,
      level: t.status.includes('滞后') ? '高' : '中',
      domain: '进度滞后',
      title: `${t.name}（${t.category}）`,
      sectionName: getSectionLabel(t.sectionId),
      owner: `${getSectionLabel(t.sectionId)}施工总工`,
      dueDate: t.timeRange,
      reason: `计划进度月序 ${t.endMonthIdx}，当前实际推进至 ${t.actualMonthIdx}（状态：${t.status}）。`,
      actionHref: '/progress/plan',
      actionLabel: '查看计划与节点',
    });
  }

  for (const n of nodes.filter((x) => x.statusTone === 'warn' || x.status.includes('滞后') || x.status.includes('盯控'))) {
    items.push({
      id: n.id,
      level: '中',
      domain: '关键节点预警',
      title: `${n.objectName} · ${n.title}`,
      sectionName: n.sectionName,
      owner: `${n.sectionName}工程部`,
      dueDate: n.planDate,
      reason: `节点任务「${n.taskName}」处于「${n.status}」状态，需盯控工序衔接。`,
      actionHref: '/progress/plan',
      actionLabel: '盯控关键节点',
    });
  }

  const domainFilter = (params.domain ?? '').trim();
  const filtered = domainFilter
    ? items.filter((it) => it.domain.includes(domainFilter) || it.title.includes(domainFilter))
    : items;

  const priorityOrder = { 高: 0, 中: 1, 低: 2 };
  filtered.sort((a, b) => priorityOrder[a.level] - priorityOrder[b.level]);

  const highCount = filtered.filter((x) => x.level === '高').length;

  return {
    cardType: 'smart_alerts',
    scopeLabel,
    totalCount: filtered.length,
    highCount,
    summary: `已实时聚合 ${scopeLabel} 进度、安全、AI视频、质量、备料与天气 6 类预警，共 ${filtered.length} 项（高优先 ${highCount} 项）。`,
    items: filtered.slice(0, 10),
    _evidence: makeEvidence({
      sources: [
        'env_weather_warnings',
        'safety_hazards',
        'safety_ai_alerts',
        'quality_issues',
        'material_inventory_items',
        'progress_plan_tasks',
        'progress_plan_nodes',
      ],
      period: '2026-11',
      recordCount: filtered.length,
    }),
  };
}
