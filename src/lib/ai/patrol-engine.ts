import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  aiPatrolReports,
  blacksoilIssues,
  envWeatherWarnings,
  materialArrivalBatches,
  materialInventoryItems,
  qualityIssues,
  safetyAiAlerts,
  safetyHazards,
  uavHazardClues,
  workSections,
  type PatrolFindingItem,
  type PatrolSuggestedAction,
} from '@/db/schema';
import { writeAuditLog } from '@/lib/api/audit';
import { formatNowLabels, type AuthSession } from '@/lib/api/auth-guard';
import { getSectionLabel } from '@/lib/ai/tools/helpers';

export async function runProactivePatrol(params: {
  scopeSectionId?: string;
  triggerType?: 'manual' | 'scheduled' | 'threshold';
  session?: AuthSession;
}) {
  const scopeSectionId =
    params.scopeSectionId && /^sec[1-6]$/.test(params.scopeSectionId)
      ? params.scopeSectionId
      : 'all';
  const scopeLabel = getSectionLabel(scopeSectionId);
  const triggerType = params.triggerType ?? 'manual';
  const nowLabels = formatNowLabels();

  const [
    sections,
    hazards,
    aiAlerts,
    qIssues,
    matInv,
    matBatches,
    weatherWarnings,
    uavClues,
    bsIssues,
  ] = await Promise.all([
    scopeSectionId === 'all'
      ? db.select().from(workSections).orderBy(asc(workSections.sortOrder))
      : db.select().from(workSections).where(eq(workSections.id, scopeSectionId)),
    scopeSectionId === 'all'
      ? db.select().from(safetyHazards)
      : db.select().from(safetyHazards).where(eq(safetyHazards.sectionId, scopeSectionId)),
    scopeSectionId === 'all'
      ? db.select().from(safetyAiAlerts)
      : db.select().from(safetyAiAlerts).where(eq(safetyAiAlerts.sectionId, scopeSectionId)),
    scopeSectionId === 'all'
      ? db.select().from(qualityIssues)
      : db.select().from(qualityIssues).where(eq(qualityIssues.sectionId, scopeSectionId)),
    scopeSectionId === 'all'
      ? db.select().from(materialInventoryItems)
      : db
          .select()
          .from(materialInventoryItems)
          .where(eq(materialInventoryItems.sectionId, scopeSectionId)),
    scopeSectionId === 'all'
      ? db.select().from(materialArrivalBatches)
      : db
          .select()
          .from(materialArrivalBatches)
          .where(eq(materialArrivalBatches.sectionId, scopeSectionId)),
    db.select().from(envWeatherWarnings).where(eq(envWeatherWarnings.status, '生效中')),
    scopeSectionId === 'all'
      ? db.select().from(uavHazardClues)
      : db.select().from(uavHazardClues).where(eq(uavHazardClues.sectionId, scopeSectionId)),
    scopeSectionId === 'all'
      ? db.select().from(blacksoilIssues)
      : db.select().from(blacksoilIssues).where(eq(blacksoilIssues.sectionId, scopeSectionId)),
  ]);

  const findings: PatrolFindingItem[] = [];
  const suggestedActions: PatrolSuggestedAction[] = [];

  // 1. Active Disaster Weather Warnings
  const scopedWeather = weatherWarnings.filter(
    (w) =>
      scopeSectionId === 'all' ||
      (Array.isArray(w.sectionIds) && w.sectionIds.includes(scopeSectionId))
  );
  for (const w of scopedWeather.slice(0, 3)) {
    const firstSec = (w.sectionIds && w.sectionIds[0]) || (scopeSectionId === 'all' ? 'sec2' : scopeSectionId);
    findings.push({
      id: `pf-env-${w.id}`,
      level: '高',
      domain: '环境与气象',
      sectionId: firstSec,
      sectionName: w.sectionLabel,
      title: `${w.title}（${w.facilityLabel} · ${w.triggerVal}）`,
      detail: `预警阈值 ${w.thresholdVal}，当日累计 ${w.extraVal}，当前状态：${w.levelLabel}。`,
      href: '/environment/weather?tab=warnings',
      sourceTable: 'env_weather_warnings',
    });
  }
  if (scopedWeather.length > 0) {
    const w0 = scopedWeather[0];
    const sec0 = (w0.sectionIds && w0.sectionIds[0]) || 'sec2';
    suggestedActions.push({
      id: `sa-vms-${Date.now().toString(36)}-1`,
      title: `草拟 ${w0.sectionLabel} 恶劣天气情报板提示单`,
      reason: `命中生效预警「${w0.title}」，按《极端降雨应急预案》第4.1条须在上游情报板发布慢行诱导。`,
      riskLevel: 'L1',
      actionType: 'draft_vms_publish',
      params: {
        boardId: 'VMS-BT-A01',
        sectionId: sec0,
        title: `${w0.sectionLabel}${w0.title}保通提示（巡检建议）`,
        line1: '雨天路滑 前方施工',
        line2: '请减速慢行 限速60',
        publishImmediately: false,
      },
      adopted: false,
    });
    suggestedActions.push({
      id: `sa-env-${Date.now().toString(36)}-2`,
      title: `派发 ${w0.facilityLabel} 雨后排水与积水核查单`,
      reason: `依据《极端降雨应急预案》第3.2条，触发超限后 30 分钟内须核查桥头排水与低洼便道。`,
      riskLevel: 'L1',
      actionType: 'create_env_inspection',
      params: {
        sectionId: sec0,
        title: `${w0.facilityLabel} ${w0.title}排水核查整改`,
        facilityName: w0.facilityLabel || '桥梁示例A',
        stake: w0.stake || 'K34+280',
        findingDesc: `主动巡检发现 ${w0.title}（${w0.triggerVal}），需排查桥头排水口堵塞与边坡汇水情况。`,
        rectifyRequire: '清理排水口并上传整改前后实景照片',
        deadline: '12-03 18:00',
      },
      adopted: false,
    });
  }

  // 2. Overdue Safety Hazards & Unverified Video AI Alerts
  const overdueHazards = hazards.filter((h) => h.overdue && h.status !== '已销项');
  const openHazards = hazards.filter((h) => h.status !== '已销项');
  for (const h of overdueHazards.slice(0, 3)) {
    findings.push({
      id: `pf-saf-${h.id}`,
      level: '高',
      domain: '安全管理',
      sectionId: h.sectionId,
      sectionName: getSectionLabel(h.sectionId),
      title: `超期安全隐患：${h.location}（${h.category}）`,
      detail: `${h.description}；责任人 ${h.owner}，原定整改期限 ${h.dueDate}，当前状态「${h.status}」。`,
      href: '/safety/ledger',
      sourceTable: 'safety_hazards',
    });
  }
  const pendingAiAlerts = aiAlerts.filter((a) => a.status === '待核实');
  if (pendingAiAlerts.length > 0) {
    const a0 = pendingAiAlerts[0];
    findings.push({
      id: `pf-vai-${a0.id}`,
      level: pendingAiAlerts.length >= 3 ? '高' : '中',
      domain: '视频AI安全预警',
      sectionId: a0.sectionId,
      sectionName: getSectionLabel(a0.sectionId),
      title: `待核实视频AI告警 ${pendingAiAlerts.length} 条（最新：${a0.event}）`,
      detail: `最新点位 ${a0.location}（${a0.camera}，算法：${a0.algorithm}），按制度须在 2 小时内人工核实。`,
      href: '/safety/ai_alert',
      sourceTable: 'safety_ai_alerts',
    });
  }
  if (overdueHazards.length > 0 || pendingAiAlerts.length > 0) {
    const targetSec = overdueHazards[0]?.sectionId ?? pendingAiAlerts[0]?.sectionId ?? 'sec2';
    suggestedActions.push({
      id: `sa-saf-${Date.now().toString(36)}-3`,
      title: `推送 ${getSectionLabel(targetSec)} 超期安全隐患督办至重点关注`,
      reason: `检测到 ${overdueHazards.length} 条超期隐患与 ${pendingAiAlerts.length} 条待核实AI告警，须纳入指挥部限时销项督办。`,
      riskLevel: 'L1',
      actionType: 'push_todo_task',
      params: {
        title: `督办 ${getSectionLabel(targetSec)} ${overdueHazards.length} 条超期安全隐患与视频告警核查销项`,
        sectionName: getSectionLabel(targetSec),
        dueDate: '2026-12-04',
        category: 'issues',
        statusTone: 'warn',
      },
      adopted: false,
    });
  }

  // 3. Open Quality Issues
  const openQuality = qIssues.filter((q) => !q.status.includes('闭环') && !q.status.includes('完成'));
  for (const qi of openQuality.slice(0, 2)) {
    findings.push({
      id: `pf-qlt-${qi.id}`,
      level: '中',
      domain: '质量管理',
      sectionId: qi.sectionId,
      sectionName: qi.section,
      title: `未闭环质量预警：${qi.title}`,
      detail: `${qi.issueType}（${qi.unit}），当前状态「${qi.status}」，限期 ${qi.deadline}。`,
      href: '/quality/issues',
      sourceTable: 'quality_issues',
    });
  }

  // 4. Material Gaps & Quarantined Batches
  const gapItems = matInv.filter((m) => m.gapQty > 0 || m.quarantineQty > 0);
  const badBatches = matBatches.filter((b) => b.status === '复检中' || b.status === '不合格');
  if (gapItems.length > 0 || badBatches.length > 0) {
    const topGap = gapItems[0];
    const sec0 = topGap?.sectionId ?? badBatches[0]?.sectionId ?? 'sec2';
    findings.push({
      id: `pf-mat-${sec0}`,
      level: badBatches.length >= 2 ? '高' : '中',
      domain: '全周期备料',
      sectionId: sec0,
      sectionName: getSectionLabel(sec0),
      title: `备料缺口/隔离风险：${gapItems.length} 项存在缺口或隔离，${badBatches.length} 批待复检/不合格`,
      detail: topGap
        ? `${topGap.yardName} ${topGap.material}（${topGap.spec}）缺口 ${topGap.gapQty}、隔离 ${topGap.quarantineQty}，须核扣可用库存。`
        : `共 ${badBatches.length} 批进场材料处于复检或隔离状态。`,
      href: '/lifecycle/material-inspect',
      sourceTable: 'material_arrival_batches',
    });
  }

  // 5. UAV Pending Hazard Clues
  const pendingUavClues = uavClues.filter((c) => c.status === '待核查');
  if (pendingUavClues.length > 0) {
    const c0 = pendingUavClues[0];
    findings.push({
      id: `pf-uav-${c0.id}`,
      level: '中',
      domain: '无人机巡检',
      sectionId: c0.sectionId,
      sectionName: getSectionLabel(c0.sectionId),
      title: `无人机待核查隐患线索 ${pendingUavClues.length} 条（${c0.title}）`,
      detail: `位于 ${c0.location}（${c0.waypoint}），建议核实后转隐患闭环或派飞复查。`,
      href: '/safety/uav-ai',
      sourceTable: 'uav_hazard_clues',
    });
    suggestedActions.push({
      id: `sa-uav-${Date.now().toString(36)}-4`,
      title: `派发无人机专项复查 ${getSectionLabel(c0.sectionId)} 异常点位（L2）`,
      reason: `针对无人机待核查线索「${c0.title}」，执行空地联动复拍确认。`,
      riskLevel: 'L2',
      actionType: 'dispatch_uav_task',
      params: {
        uavId: 'UAV-A01',
        sectionId: c0.sectionId,
        taskName: `${getSectionLabel(c0.sectionId)}无人机隐患线索复查任务`,
        target: c0.location,
        scene: '桥梁专项',
        routeCode: 'HX-QL-A01',
      },
      adopted: false,
    });
  }

  // 6. Blacksoil Open / Overdue Issues
  const openBlacksoil = bsIssues.filter((b) => b.status !== '已销项');
  if (openBlacksoil.length > 0) {
    const b0 = openBlacksoil[0];
    findings.push({
      id: `pf-blk-${b0.id}`,
      level: b0.isOverdue ? '高' : '低',
      domain: '黑土地保护',
      sectionId: b0.sectionId,
      sectionName: b0.sectionName,
      title: `黑土地未销项问题 ${openBlacksoil.length} 项（${b0.title}）`,
      detail: `${b0.locationLabel}（${b0.responsibleUnit}），状态「${b0.status}」，限期 ${b0.deadline}。`,
      href: '/environment/inspection',
      sourceTable: 'blacksoil_issues',
    });
  }

  // 7. Lagging Section Progress
  const laggingSections = sections.filter((s) => (s.progressMetrics[1] ?? 100) < 62);
  if (laggingSections.length > 0) {
    const ls = laggingSections[0];
    findings.push({
      id: `pf-prg-${ls.id}`,
      level: '中',
      domain: '进度管理',
      sectionId: ls.id,
      sectionName: ls.name,
      title: `${ls.name} 桥梁工程形象进度偏慢（${ls.progressMetrics[1]}%）`,
      detail: `当前路基 ${ls.progressMetrics[0]}%、桥梁 ${ls.progressMetrics[1]}%、路面 ${ls.progressMetrics[2]}%，建议核查冬施资源与梁板架设排程。`,
      href: '/progress/plan',
      sourceTable: 'work_sections',
    });
  }

  // Compute weighted health score (0-100)
  const highCount = findings.filter((f) => f.level === '高').length;
  const medCount = findings.filter((f) => f.level === '中').length;
  const lowCount = findings.filter((f) => f.level === '低').length;
  const rawScore = 100 - highCount * 6 - medCount * 3 - lowCount * 1;
  const healthScore = Math.max(52, Math.min(99, rawScore));

  // Ensure at least one actionable suggestion exists
  if (suggestedActions.length === 0) {
    suggestedActions.push({
      id: `sa-todo-${Date.now().toString(36)}`,
      title: `推送 ${scopeLabel} 周期例行巡检备忘至重点关注`,
      reason: '保持关键施工节点与安全质量受控态势跟踪。',
      riskLevel: 'L1',
      actionType: 'push_todo_task',
      params: {
        title: `${scopeLabel} 工程态势例行巡检复核`,
        sectionName: scopeSectionId === 'all' ? '二工区' : scopeLabel,
        dueDate: '2026-12-06',
        category: 'nodes',
        statusTone: 'info',
      },
      adopted: false,
    });
  }

  const reportId = `PTR-${Date.now().toString(36).toUpperCase()}`;
  const title = `${scopeLabel}主动巡检简报（${nowLabels.fullMinute}）`;
  const summary = `本次巡检并行扫描 ${sections.length} 个工区、8 类核心业务台账（含 ${openHazards.length} 条未销项隐患、${openQuality.length} 条质量预警、${scopedWeather.length} 条生效天气预警与 ${badBatches.length} 批隔离/复检备料），综合健康评分 **${healthScore}/100**，识别高风险 ${highCount} 项、中风险 ${medCount} 项，已自动生成 ${suggestedActions.length} 条可一键闭环的处置建议。`;

  const [created] = await db
    .insert(aiPatrolReports)
    .values({
      id: reportId,
      title,
      triggerType,
      scopeSectionId,
      healthScore,
      summary,
      findings,
      suggestedActions,
      unread: true,
      createdBy: params.session?.user.name || '系统主动巡检引擎',
    })
    .returning();

  await writeAuditLog({
    moduleId: 'ai',
    action: 'AI智能体主动巡检生成简报',
    target: `${reportId} · ${scopeLabel} (健康度 ${healthScore})`,
    detail: { reportId, scopeSectionId, healthScore, highCount, medCount, triggerType },
    session: params.session,
    swallowError: true,
  });

  return created;
}
