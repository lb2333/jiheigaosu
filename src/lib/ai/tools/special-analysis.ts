import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  materialArrivalBatches,
  materialInventoryItems,
  materialReports,
  materialYards,
  poiObjects,
  progressCategoryStats,
  progressPlanNodes,
  progressPlanTasks,
  qualityBeamRecords,
  qualityIssues,
  qualityLabRecords,
  qualityMixingRecords,
  qualityPavementRecords,
  qualitySectionMetrics,
  workSections,
} from '@/db/schema';
import { getSectionLabel, makeEvidence } from '@/lib/ai/tools/helpers';
import type { SpecialAnalysisCard } from '@/lib/ai/types';

export type SpecialAnalysisTopic = 'beam_yard' | 'quality' | 'progress' | 'material';

export async function runAnalyzeSpecialTopic(params: {
  topic: SpecialAnalysisTopic;
  sectionId?: string;
}): Promise<SpecialAnalysisCard> {
  const secId = params.sectionId && params.sectionId !== 'all' ? params.sectionId : 'all';
  const scopeLabel = getSectionLabel(secId);

  if (params.topic === 'beam_yard') {
    const [beams, poiRows, secMetrics] = await Promise.all([
      secId === 'all'
        ? db.select().from(qualityBeamRecords).orderBy(asc(qualityBeamRecords.sortOrder))
        : db.select().from(qualityBeamRecords).where(eq(qualityBeamRecords.sectionId, secId)),
      db.select().from(poiObjects).where(eq(poiObjects.id, 'beamYardA')).limit(1),
      db.select().from(qualitySectionMetrics).orderBy(asc(qualitySectionMetrics.sortOrder)),
    ]);

    const beamYardPoi = poiRows[0];
    const totalYardBeams = secMetrics.reduce((s, m) => s + m.beams, 0);
    const alertBeams = beams.filter((b) => b.alertTitle || b.statusState !== 'normal');
    const tensionDone = beams.filter((b) => b.tension.includes('完成') || b.tension.includes('合格')).length;
    const groutDone = beams.filter((b) => b.grout.includes('完成') || b.grout.includes('合格')).length;
    const passPct = beams.length > 0 ? Math.round(((beams.length - alertBeams.length) / beams.length) * 1000) / 10 : 100;

    return {
      cardType: 'special_analysis',
      topic: 'beam_yard',
      topicTitle: '智慧梁场专项智能分析',
      scopeLabel,
      summary: `已核查全线预制梁台账（累计预制 ${totalYardBeams} 片，台座采样记录 ${beams.length} 批），重点对比「梁场示例A」产能、张拉压浆与养护温湿度指标。`,
      metrics: [
        { label: '全线预制梁累计产量', value: `${totalYardBeams} 片`, pct: 91.2, status: 'ok' },
        { label: '梁场示例A 进度', value: beamYardPoi?.metrics.beamsDone ?? '218 / 240 片', pct: 91.2, status: 'ok' },
        { label: '抽检工序正常率', value: `${passPct}%`, pct: passPct, status: alertBeams.length > 0 ? 'warn' : 'ok' },
        { label: '张拉 / 压浆完成批', value: `${tensionDone} / ${groutDone} 批`, status: 'ok' },
      ],
      highlights: [
        `产能领先：${beamYardPoi ? `${beamYardPoi.name}（${beamYardPoi.stake}）已完成 ${beamYardPoi.metrics.beamsDone}，形象进度 ${beamYardPoi.metrics.progress}` : `全线累计产出预制梁 ${totalYardBeams} 片`}。`,
        `智能张拉与压浆自动采集正常推进，已有 ${tensionDone} 批完成张拉、${groutDone} 批完成压浆。`,
      ],
      weaknesses:
        alertBeams.length > 0
          ? alertBeams.slice(0, 3).map(
              (b) => `${b.yard} 台座 ${b.pedestal}（${b.beamType}）：${b.alertTitle || '养护/工序参数波动'}（温度 ${b.temp} / 湿度 ${b.humidity} / 状态 ${b.alertState || b.statusState}）`
            )
          : ['当前台座采样未见超限报警，需持续关注冬季蒸养温湿度保持。'],
      rootCauses: [
        alertBeams.length > 0
          ? `局部台座出现「${alertBeams[0].alertTitle || '温湿度/压浆压力波动'}」，多由高寒夜间保温覆盖衔接或台座周转节奏紧张导致。`
          : '高寒气候条件下夜间养护温湿度波动及架桥机安装窗口期易形成产存平衡压力。',
      ],
      recommendations: [
        '优先对存在预警的台座复核蒸汽养护温湿度与压浆压力曲线；',
        '结合「桥梁示例A」架梁进度统筹台座出梁顺序，避免存梁区积压。',
      ],
      jumpHref: '/quality/beamYard',
      jumpLabel: '进入智慧梁场专题页',
      _evidence: makeEvidence({
        sources: ['quality_beam_records', 'quality_section_metrics', 'poi_objects'],
        recordCount: beams.length + secMetrics.length,
      }),
    };
  }

  if (params.topic === 'quality') {
    const [secMetrics, labRows, mixRows, pavRows, qIssues] = await Promise.all([
      secId === 'all'
        ? db.select().from(qualitySectionMetrics).orderBy(asc(qualitySectionMetrics.sortOrder))
        : db.select().from(qualitySectionMetrics).where(eq(qualitySectionMetrics.sectionId, secId)),
      secId === 'all'
        ? db.select().from(qualityLabRecords).orderBy(asc(qualityLabRecords.sortOrder))
        : db.select().from(qualityLabRecords).where(eq(qualityLabRecords.sectionId, secId)),
      secId === 'all'
        ? db.select().from(qualityMixingRecords).orderBy(asc(qualityMixingRecords.sortOrder))
        : db.select().from(qualityMixingRecords).where(eq(qualityMixingRecords.sectionId, secId)),
      secId === 'all'
        ? db.select().from(qualityPavementRecords).orderBy(asc(qualityPavementRecords.sortOrder))
        : db.select().from(qualityPavementRecords).where(eq(qualityPavementRecords.sectionId, secId)),
      secId === 'all'
        ? db.select().from(qualityIssues).orderBy(asc(qualityIssues.sortOrder))
        : db.select().from(qualityIssues).where(eq(qualityIssues.sectionId, secId)),
    ]);

    const sortedMetrics = [...secMetrics].sort((a, b) => b.qualityRate - a.qualityRate);
    const topSec = sortedMetrics[0];
    const lowSec = sortedMetrics[sortedMetrics.length - 1];
    const avgQuality =
      secMetrics.length > 0 ? secMetrics.reduce((s, x) => s + x.qualityRate, 0) / secMetrics.length : 0;
    const avgLab =
      secMetrics.length > 0 ? secMetrics.reduce((s, x) => s + x.labPassRate, 0) / secMetrics.length : 0;
    const abnormalMix = mixRows.filter((m) => !m.judge.includes('合格') || m.alertTitle);
    const abnormalPav = pavRows.filter((p) => !p.judge.includes('合格') || p.alertTitle);
    const openIssues = qIssues.filter((i) => !i.status.includes('闭环') && !i.status.includes('完成'));

    return {
      cardType: 'special_analysis',
      topic: 'quality',
      topicTitle: '工程质量专项智能分析',
      scopeLabel,
      summary: `已联查各工区质量指标、试验室（${labRows.length} 条）、拌合站（${mixRows.length} 盘）、摊铺压实（${pavRows.length} 条）与质量预警（${qIssues.length} 项）。`,
      metrics: [
        { label: '平均质量综合评分', value: `${avgQuality.toFixed(1)}%`, pct: avgQuality, status: avgQuality >= 98 ? 'ok' : 'warn' },
        { label: '试验室检测合格率', value: `${avgLab.toFixed(1)}%`, pct: avgLab, status: avgLab >= 98.5 ? 'ok' : 'warn' },
        { label: '拌合站异常盘次', value: `${abnormalMix.length} 盘`, status: abnormalMix.length > 0 ? 'warn' : 'ok' },
        { label: '未闭环质量问题', value: `${openIssues.length} 项`, status: openIssues.length > 0 ? 'danger' : 'ok' },
      ],
      highlights: [
        topSec ? `标杆表现：${topSec.name} 综合质量评分 ${topSec.qualityRate}%、试验合格率 ${topSec.labPassRate}%。` : '试验室主控项目合格率保持 98% 以上。',
        `全线累计完成试验 ${secMetrics.reduce((s, x) => s + x.labBatches, 0)} 批、拌合 ${secMetrics.reduce((s, x) => s + x.mixVol, 0).toFixed(0)} m³。`,
      ],
      weaknesses: [
        ...(lowSec && lowSec.sectionId !== topSec?.sectionId
          ? [`相对薄弱：${lowSec.name} 综合评分 ${lowSec.qualityRate}%（质量预警 ${lowSec.issuesCount} 项），低于全线均值。`]
          : []),
        ...(abnormalMix.slice(0, 2).map((m) => `拌合波动：${m.section} ${m.station}（${m.mixCode}）${m.alertTitle || m.deviation}。`)),
        ...(abnormalPav.slice(0, 1).map((p) => `摊铺偏差：${p.section} ${p.stake}（${p.layer}）${p.alertTitle || `压实度 ${p.compaction}%`}。`)),
      ],
      rootCauses: [
        openIssues[0]
          ? `核心诱因聚焦于「${openIssues[0].issueType}」：${openIssues[0].description}（责任单位：${openIssues[0].unit}）。`
          : '质量波动主要受骨料含水率变化导致的配合比偏差、摊铺碾压温度衰减及试验复检周期影响。',
      ],
      recommendations: [
        '核查异常拌合站骨料称量与温控校准，锁定超差批次并复测留样；',
        '督促未闭环质量预警责任单位按期完成整改并上传复检报告至「质量追溯」。',
      ],
      jumpHref: '/quality/issues',
      jumpLabel: '查看质量预警与闭环台账',
      _evidence: makeEvidence({
        sources: [
          'quality_section_metrics',
          'quality_lab_records',
          'quality_mixing_records',
          'quality_pavement_records',
          'quality_issues',
        ],
        recordCount: secMetrics.length + labRows.length + mixRows.length + pavRows.length + qIssues.length,
      }),
    };
  }

  if (params.topic === 'progress') {
    const [sections, cats, tasks, nodes] = await Promise.all([
      db.select().from(workSections).orderBy(asc(workSections.sortOrder)),
      db
        .select()
        .from(progressCategoryStats)
        .where(eq(progressCategoryStats.period, '2026-11'))
        .orderBy(asc(progressCategoryStats.sortOrder)),
      secId === 'all'
        ? db.select().from(progressPlanTasks).orderBy(asc(progressPlanTasks.sortOrder))
        : db.select().from(progressPlanTasks).where(eq(progressPlanTasks.sectionId, secId)),
      secId === 'all'
        ? db.select().from(progressPlanNodes).orderBy(asc(progressPlanNodes.seq))
        : db.select().from(progressPlanNodes).where(eq(progressPlanNodes.sectionId, secId)),
    ]);

    const scopeCats = cats.filter((c) => c.sectionId === secId);
    const rankedSec = [...sections].sort(
      (a, b) => (b.progressMetrics[0] + b.progressMetrics[1]) - (a.progressMetrics[0] + a.progressMetrics[1])
    );
    const leadSec = rankedSec[0];
    const lagSec = rankedSec[rankedSec.length - 1];
    const lagTasks = tasks.filter((t) => t.status.includes('滞后') || t.status.includes('预警') || t.actualMonthIdx < t.endMonthIdx - 0.5);
    const warnNodes = nodes.filter((n) => n.statusTone === 'warn' || n.status.includes('滞后') || n.status.includes('重点'));

    return {
      cardType: 'special_analysis',
      topic: 'progress',
      topicTitle: '工程进度专项智能分析',
      scopeLabel,
      summary: `已对比全线六工区施工形象进度、2026-11 周期分类工程量（${scopeCats.length} 类）及计划关键节点（${nodes.length} 项）。`,
      metrics: scopeCats.slice(0, 4).map((c) => ({
        label: c.categoryName,
        value: `${c.pct.toFixed(1)}%`,
        pct: c.pct,
        status: c.pct >= 70 ? 'ok' : c.pct >= 45 ? 'warn' : 'danger',
      })),
      highlights: [
        leadSec
          ? `进度领先：${leadSec.name}（路基 ${leadSec.progressMetrics[0]}%、桥梁 ${leadSec.progressMetrics[1]}%、场站 ${leadSec.progressMetrics[3]}%）。`
          : '场站与路基工程整体推进较快。',
        ...scopeCats
          .filter((c) => c.pct >= 70)
          .slice(0, 2)
          .map((c) => `${c.categoryName}已完成 ${c.doneQty} / ${c.totalQty} ${c.unit}（${c.pct.toFixed(1)}%）。`),
      ],
      weaknesses: [
        ...(lagSec ? [`进度偏慢：${lagSec.name}（路基 ${lagSec.progressMetrics[0]}%、桥梁 ${lagSec.progressMetrics[1]}%、路面 ${lagSec.progressMetrics[2]}%）。`] : []),
        ...scopeCats
          .filter((c) => c.pct < 50)
          .slice(0, 2)
          .map((c) => `滞后分项：${c.categoryName} 仅完成 ${c.pct.toFixed(1)}%，属当前主要短板。`),
        ...lagTasks.slice(0, 2).map((t) => `计划偏差任务：${t.name}（${t.status}）。`),
      ],
      rootCauses: [
        warnNodes[0]
          ? `关键线路卡点：「${warnNodes[0].sectionName} · ${warnNodes[0].objectName}」节点（${warnNodes[0].title}）处于「${warnNodes[0].status}」，制约后续路面与桥面系连续作业。`
          : '路面、交安与绿化受路基交验及桥梁上部架设前置工序制约，呈阶段性后置特征。',
      ],
      recommendations: [
        '聚焦滞后工区（如四工区）跨河桥盖梁与路基交验衔接，压实旬度节点；',
        '打开「BIM 进度模拟」对比方案A/B工序排布，动态优化冬季施工资源投入。',
      ],
      jumpHref: '/progress/plan',
      jumpLabel: '查看计划与关键节点',
      _evidence: makeEvidence({
        sources: ['work_sections', 'progress_category_stats', 'progress_plan_tasks', 'progress_plan_nodes'],
        period: '2026-11',
        recordCount: sections.length + scopeCats.length + tasks.length + nodes.length,
      }),
    };
  }

  // topic === 'material'
  const [invRows, yards, reports, batches] = await Promise.all([
    secId === 'all'
      ? db.select().from(materialInventoryItems).where(eq(materialInventoryItems.period, '2026年11月')).orderBy(asc(materialInventoryItems.sortOrder))
      : db.select().from(materialInventoryItems).where(eq(materialInventoryItems.sectionId, secId)).orderBy(asc(materialInventoryItems.sortOrder)),
    db.select().from(materialYards).orderBy(asc(materialYards.sortOrder)),
    secId === 'all'
      ? db.select().from(materialReports).orderBy(asc(materialReports.sortOrder))
      : db.select().from(materialReports).where(eq(materialReports.sectionId, secId)),
    secId === 'all'
      ? db.select().from(materialArrivalBatches).orderBy(asc(materialArrivalBatches.sortOrder))
      : db.select().from(materialArrivalBatches).where(eq(materialArrivalBatches.sectionId, secId)),
  ]);

  const inv11 = invRows.filter((i) => i.period === '2026年11月');
  const totalPlan = inv11.reduce((s, x) => s + x.planQty, 0);
  const totalUsable = inv11.reduce((s, x) => s + x.usableQty, 0);
  const totalGap = inv11.reduce((s, x) => s + x.gapQty, 0);
  const totalQuarantine = inv11.reduce((s, x) => s + x.quarantineQty, 0);
  const usableRate = totalPlan > 0 ? Math.round((totalUsable / totalPlan) * 1000) / 10 : 100;
  const gapItems = [...inv11].filter((i) => i.gapQty > 0 || i.quarantineQty > 0).sort((a, b) => b.gapQty - a.gapQty);
  const recheckBatches = batches.filter((b) => b.status === '复检中' || b.status === '不合格' || b.status === '待检');
  const pendingReports = reports.filter((r) => r.confirmStatus === '待确认');

  return {
    cardType: 'special_analysis',
    topic: 'material',
    topicTitle: '全周期备料专项智能分析',
    scopeLabel,
    summary: `已核查 ${scopeLabel} 2026年11月备料台账（${inv11.length} 项）、进场检验批次（${batches.length} 批）及备料日报（${reports.length} 份）。`,
    metrics: [
      { label: '可用量满足率', value: `${usableRate}%`, pct: usableRate, status: usableRate >= 90 ? 'ok' : 'warn' },
      { label: '累计缺口量', value: `${totalGap}`, status: totalGap > 0 ? 'warn' : 'ok' },
      { label: '隔离待处置量', value: `${totalQuarantine}`, status: totalQuarantine > 0 ? 'danger' : 'ok' },
      { label: '待检/复检/不合格批', value: `${recheckBatches.length} 批`, status: recheckBatches.length > 0 ? 'warn' : 'ok' },
    ],
    highlights: [
      `共管理 ${yards.length} 座料场，累计计划备料 ${totalPlan}、当前合格可用 ${totalUsable}。`,
      ...inv11
        .filter((i) => i.gapQty === 0 && i.quarantineQty === 0)
        .slice(0, 2)
        .map((i) => `${i.yardName} ${i.material}（${i.spec}）库存充足，状态「${i.status}」。`),
    ],
    weaknesses:
      gapItems.length > 0
        ? gapItems.slice(0, 3).map(
            (i) => `${i.yardName} · ${i.material}（${i.spec}）：缺口 ${i.gapQty}，隔离 ${i.quarantineQty}（状态：${i.status}）。`
          )
        : ['当前暂无明显备料缺口，请继续保持进场批次日检节奏。'],
    rootCauses: [
      `缺口成因拆解：① 不合格/复检占用：共有 ${recheckBatches.length} 个进场批次处于待检/复检/不合格状态，直接扣减可用量（隔离总量 ${totalQuarantine}）；② 日报核对滞后：仍有 ${pendingReports.length} 份备料日报待确认。`,
    ],
    recommendations: [
      '优先核查复检及不合格批次（见「检验与现场关联」），落实退场补供或降级处置；',
      '及时确认「待确认」备料日报并调度邻近料场余量平衡。',
    ],
    jumpHref: '/lifecycle/material-inspect',
    jumpLabel: '进入检验与备料缺口排查',
    _evidence: makeEvidence({
      sources: ['material_inventory_items', 'material_yards', 'material_reports', 'material_arrival_batches'],
      period: '2026年11月',
      recordCount: inv11.length + yards.length + reports.length + batches.length,
    }),
  };
}
