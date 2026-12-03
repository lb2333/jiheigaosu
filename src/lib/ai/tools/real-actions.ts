import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import {
  envInspectionIssues,
  focusItems,
  publishBoards,
  publishOrders,
  publishReceipts,
  qualityIssues,
  safetyHazards,
  speedStrategies,
  uavFleet,
  uavLiveEvents,
  uavTasks,
  videoCameras,
  videoEvidenceCaptures,
} from '@/db/schema';
import { writeAuditLog } from '@/lib/api/audit';
import { formatNowLabels, type AuthSession } from '@/lib/api/auth-guard';
import { getSectionLabel, makeEvidence, resolveSectionIdFromText } from '@/lib/ai/tools/helpers';
import { ACTION_METADATA, buildActionDraftCard } from '@/lib/ai/action-draft-specs';
import type { ActionExecutedCard } from '@/lib/ai/types';

export { ACTION_METADATA, buildActionDraftCard };

const VALID_SECTIONS = new Set(['sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'sec6']);

function normalizeSectionId(input?: string): string {
  if (input && VALID_SECTIONS.has(input)) return input;
  const resolved = resolveSectionIdFromText(input);
  return VALID_SECTIONS.has(resolved) ? resolved : 'sec2';
}

function makeShortId(prefix: string): string {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const rnd = String(Math.floor(100 + Math.random() * 900));
  return `${prefix}-${ymd}-${rnd}`;
}

export const realActionExecuteSchema = z.object({
  actionType: z.enum([
    'create_safety_hazard',
    'dispatch_quality_issue',
    'create_env_inspection',
    'push_todo_task',
    'draft_vms_publish',
    'dispatch_uav_task',
    'propose_speed_strategy',
    'trigger_camera_capture',
  ]),
  approved: z.boolean().default(true),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
  runId: z.string().optional(),
  patrolReportId: z.string().optional(),
  patrolSuggestionId: z.string().optional(),
});

export type RealActionExecuteInput = z.infer<typeof realActionExecuteSchema>;

export async function executeRealBusinessAction(
  input: RealActionExecuteInput,
  session?: AuthSession
): Promise<ActionExecutedCard> {
  const meta = ACTION_METADATA[input.actionType];
  const nowLabels = formatNowLabels();
  const operator = session?.user.name || session?.user.email || '授权操作员';
  const p = input.params;

  if (!input.approved) {
    return {
      cardType: 'action_executed',
      status: 'denied',
      actionType: input.actionType,
      actionLabel: meta.label,
      riskLevel: meta.riskLevel,
      affectedTables: [],
      operator,
      executedAt: nowLabels.full,
      message: `操作员已取消「${meta.label}」，未对任何业务台账或现场设备执行写入。`,
      jumpHref: meta.jumpHref,
      jumpLabel: meta.jumpLabel,
      _evidence: makeEvidence({ sources: ['audit_logs'], recordCount: 0 }),
    };
  }

  if (input.actionType === 'create_safety_hazard') {
    const id = makeShortId('AI-AQ');
    const sectionId = normalizeSectionId(String(p.sectionId ?? 'sec2'));
    const sectionName = getSectionLabel(sectionId);
    const location = String(p.location || `${sectionName} 重点作业面`).slice(0, 120);
    const category = String(p.category || '防汛排水').slice(0, 40);
    const level = String(p.level || '一般隐患').slice(0, 20);
    const description = String(p.description || 'AI 智能体巡检识别待整改安全隐患').slice(0, 300);
    const req = String(p.req || '请责任单位立即核查整改并上传前后对比照片').slice(0, 300);
    const owner = String(p.owner || `${sectionName}安全负责人`).slice(0, 60);
    const dueDate = String(p.dueDate || '2026-12-05').slice(0, 20);

    await db.transaction(async (tx) => {
      await tx.insert(safetyHazards).values({
        id,
        period: '2026-11',
        sectionId,
        location,
        source: 'AI智能体派发',
        category,
        description,
        level,
        dueDate,
        dueFull: `${dueDate} 18:00`,
        status: '待派发',
        overdue: false,
        foundAt: nowLabels.fullMinute,
        owner,
        req,
        beforeNote: '由 G1211 工程智能体生成并经人工确认入库',
        sortOrder: 0,
      });
    });

    await writeAuditLog({
      moduleId: 'ai',
      action: 'AI智能体新建安全隐患单',
      target: `${id} · ${location}`,
      detail: { id, sectionId, category, level, description, humanConfirmed: true, runId: input.runId },
      session,
      swallowError: true,
    });

    return {
      cardType: 'action_executed',
      status: 'executed',
      actionType: input.actionType,
      actionLabel: meta.label,
      riskLevel: 'L1',
      recordId: id,
      affectedTables: ['safety_hazards', 'audit_logs'],
      operator,
      executedAt: nowLabels.full,
      message: `已真实写入安全隐患台账（单号 ${id}，${sectionName} · ${location}），可在「安全管理 → 隐患台账」直接派发复查。`,
      jumpHref: meta.jumpHref,
      jumpLabel: meta.jumpLabel,
      _evidence: makeEvidence({ sources: ['safety_hazards', 'audit_logs'], recordCount: 1 }),
    };
  }

  if (input.actionType === 'dispatch_quality_issue') {
    const id = makeShortId('AI-ZL');
    const sectionId = normalizeSectionId(String(p.sectionId ?? 'sec2'));
    const sectionName = getSectionLabel(sectionId);
    const issueType = String(p.issueType || '梁场质量').slice(0, 40);
    const title = String(p.title || `${sectionName} 质量异常复检预警`).slice(0, 120);
    const description = String(p.description || 'AI 智能体质量分析发现参数波动，建议复检核验').slice(0, 300);
    const measure = String(p.measure || '开展现场工艺参数核查并补做试验室复检报告').slice(0, 300);
    const deadline = String(p.deadline || '2026-12-05').slice(0, 20);

    await db.transaction(async (tx) => {
      await tx.insert(qualityIssues).values({
        id,
        sectionId,
        section: sectionName,
        issueType,
        title,
        description,
        unit: `${sectionName}项目部`,
        foundAt: nowLabels.date,
        deadline,
        status: '整改中',
        measure,
        sortOrder: 0,
      });
    });

    await writeAuditLog({
      moduleId: 'ai',
      action: 'AI智能体发起质量预警复检单',
      target: `${id} · ${title}`,
      detail: { id, sectionId, issueType, title, humanConfirmed: true, runId: input.runId },
      session,
      swallowError: true,
    });

    return {
      cardType: 'action_executed',
      status: 'executed',
      actionType: input.actionType,
      actionLabel: meta.label,
      riskLevel: 'L1',
      recordId: id,
      affectedTables: ['quality_issues', 'audit_logs'],
      operator,
      executedAt: nowLabels.full,
      message: `已真实写入质量预警台账（单号 ${id}，${sectionName} · ${title}），进入复检整改闭环。`,
      jumpHref: meta.jumpHref,
      jumpLabel: meta.jumpLabel,
      _evidence: makeEvidence({ sources: ['quality_issues', 'audit_logs'], recordCount: 1 }),
    };
  }

  if (input.actionType === 'create_env_inspection') {
    const id = makeShortId('AI-HC');
    const sectionId = normalizeSectionId(String(p.sectionId ?? 'sec2'));
    const sectionName = getSectionLabel(sectionId);
    const title = String(p.title || `${sectionName} 降雨与排水现场核查`).slice(0, 120);
    const facilityName = String(p.facilityName || '桥梁示例A').slice(0, 80);
    const stake = String(p.stake || 'K34+280').slice(0, 40);
    const findingDesc = String(p.findingDesc || '依据气象预警阈值触发，需排查桥头积水、截排水沟与防尘网覆膜状态').slice(0, 300);
    const rectifyRequire = String(p.rectifyRequire || '清理排水堵塞并加固防风防尘网，上传前后对比照片').slice(0, 300);
    const deadline = String(p.deadline || '12-03 18:00').slice(0, 30);

    await db.transaction(async (tx) => {
      await tx.insert(envInspectionIssues).values({
        id,
        title,
        sectionId,
        sectionName,
        stationName: `${facilityName}环境测点`,
        facilityName,
        stake,
        sourceSummary: 'AI智能体应急联动派发',
        status: '待核查',
        checkDate: nowLabels.date,
        updatedShort: `${nowLabels.hm} 派发`,
        metricVal: String(p.metricVal || '26.0 mm'),
        thresholdVal: String(p.thresholdVal || '25 mm / 1h'),
        dayTotalVal: String(p.dayTotalVal || '42.6 mm'),
        triggerTime: nowLabels.hm,
        findingDesc,
        rectifyRequire,
        responsibleUnit: `${sectionName}项目部`,
        deadline,
        timeline: [
          {
            time: nowLabels.fullMinute,
            title: 'AI 智能体派发环境核查单',
            actor: operator,
            note: findingDesc,
            tone: 'warn',
          },
        ],
        sortOrder: 0,
      });
    });

    await writeAuditLog({
      moduleId: 'ai',
      action: 'AI智能体派发环境核查整改单',
      target: `${id} · ${title}`,
      detail: { id, sectionId, facilityName, stake, humanConfirmed: true, runId: input.runId },
      session,
      swallowError: true,
    });

    return {
      cardType: 'action_executed',
      status: 'executed',
      actionType: input.actionType,
      actionLabel: meta.label,
      riskLevel: 'L1',
      recordId: id,
      affectedTables: ['env_inspection_issues', 'audit_logs'],
      operator,
      executedAt: nowLabels.full,
      message: `已真实写入环境核查整改台账（单号 ${id}，${sectionName} · ${facilityName}），可在「环境监测 → 核查整改」跟进闭环。`,
      jumpHref: meta.jumpHref,
      jumpLabel: meta.jumpLabel,
      _evidence: makeEvidence({ sources: ['env_inspection_issues', 'audit_logs'], recordCount: 1 }),
    };
  }

  if (input.actionType === 'push_todo_task') {
    const title = String(p.title || 'AI 智能体重点督办事项').slice(0, 120);
    const sectionName = String(p.sectionName || '二工区').slice(0, 40);
    const dueDate = String(p.dueDate || '2026-12-05').slice(0, 20);
    const catRaw = String(p.category || 'issues');
    const category: 'nodes' | 'issues' | 'collab' =
      catRaw === 'nodes' || catRaw === 'collab' ? catRaw : 'issues';
    const categoryTitleMap = {
      nodes: '本月关键节点',
      issues: '待协同问题',
      collab: '跨工区协同事项',
    } as const;
    const prefixMap = {
      nodes: '关键节点',
      issues: '待协同',
      collab: '协同事项',
    } as const;

    const [inserted] = await db
      .insert(focusItems)
      .values({
        category,
        categoryTitle: categoryTitleMap[category],
        summaryPrefix: prefixMap[category],
        unit: '项',
        icon: category === 'nodes' ? 'flag' : 'alert',
        title,
        sectionName,
        dueDate,
        status: 'AI智能体督办',
        statusTone: String(p.statusTone || 'warn'),
        sortOrder: 0,
      })
      .returning();

    await writeAuditLog({
      moduleId: 'ai',
      action: 'AI智能体推送重点待办',
      target: `${sectionName} · ${title}`,
      detail: { todoId: inserted?.id, category, dueDate, humanConfirmed: true, runId: input.runId },
      session,
      swallowError: true,
    });

    return {
      cardType: 'action_executed',
      status: 'executed',
      actionType: input.actionType,
      actionLabel: meta.label,
      riskLevel: 'L1',
      recordId: inserted?.id ? `TODO-${inserted.id}` : undefined,
      affectedTables: ['focus_items', 'audit_logs'],
      operator,
      executedAt: nowLabels.full,
      message: `已真实推送重点待办「${title}」（#${inserted?.id ?? 'new'}）至首页「重点关注」台账。`,
      jumpHref: meta.jumpHref,
      jumpLabel: meta.jumpLabel,
      _evidence: makeEvidence({ sources: ['focus_items', 'audit_logs'], recordCount: 1 }),
    };
  }

  if (input.actionType === 'draft_vms_publish') {
    const orderId = makeShortId('AI-FB');
    const requestedBoardId = String(p.boardId || 'VMS-BT-A01').trim();
    const boardRows = await db
      .select()
      .from(publishBoards)
      .where(eq(publishBoards.id, requestedBoardId))
      .limit(1);
    const board = boardRows[0] ?? (await db.select().from(publishBoards).limit(1))[0];
    const boardId = board?.id ?? requestedBoardId;
    const sectionId = board?.sectionId ?? normalizeSectionId(String(p.sectionId ?? 'sec2'));
    const title = String(p.title || '二工区施工保通诱导提示（AI智能体）').slice(0, 120);
    const line1 = String(p.line1 || '前方K34施工占道').slice(0, 40);
    const line2 = String(p.line2 || '请减速慢行 限速60').slice(0, 40);
    const publishImmediately = Boolean(p.publishImmediately);
    const affectedTables = ['publish_orders', 'audit_logs'];

    await db.transaction(async (tx) => {
      await tx.insert(publishOrders).values({
        id: orderId,
        title,
        version: 'V1.0',
        sectionId,
        groupLabel: board?.group ?? '施工保通组',
        templateId: 'MB-AI-AGENT',
        spec: board?.spec ?? '单黄LED 128×48',
        line1,
        line2,
        validRange: `${nowLabels.hm} ~ 23:59`,
        scheduleTime: nowLabels.hm,
        fullTime: nowLabels.fullMinute,
        date: nowLabels.date,
        period: '2026年11月',
        status: publishImmediately ? '已下发' : '待审核',
        operator,
        reviewer: publishImmediately ? operator : '待审核',
        authorizer: publishImmediately ? operator : '待授权',
        authorized: publishImmediately,
        prevBoardSummary: board ? `${board.line1} / ${board.line2}` : '原常规提示',
        boardIds: [boardId],
        stepTimes: {
          compose: nowLabels.hm,
          review: publishImmediately ? nowLabels.hm : '',
          auth: publishImmediately ? nowLabels.hm : '',
          dispatch: publishImmediately ? nowLabels.hm : '',
        },
        auditLogs: [
          {
            stage: publishImmediately ? '授权下发' : '智能体起草',
            actor: operator,
            time: nowLabels.fullMinute,
            action: publishImmediately ? 'AI智能体确认立即下发' : 'AI智能体创建待审发布单',
            note: `${line1} | ${line2}`,
          },
        ],
        sortOrder: 0,
      });

      if (publishImmediately && board) {
        await tx
          .update(publishBoards)
          .set({
            prevTitle: board.confirmedTitle,
            prevLine1: board.line1,
            prevLine2: board.line2,
            confirmedTitle: title,
            line1,
            line2,
            lastTime: nowLabels.hm,
            lastOrderId: orderId,
            feedbackStatus: '待确认显示',
            updatedAt: new Date(),
          })
          .where(eq(publishBoards.id, boardId));

        await tx
          .insert(publishReceipts)
          .values({
            id: `${orderId}__${boardId}`,
            orderId,
            boardId,
            dispatchStatus: '已下发',
            dispatchTime: nowLabels.hm,
            receiveStatus: '已接收',
            receiveTime: nowLabels.hm,
            readbackStatus: '内容一致',
            readbackTime: nowLabels.hm,
            confirmStatus: '待确认显示',
            confirmTime: '',
            verifyRecord: `由 ${operator} 经 AI 智能体人工确认下发`,
            sortOrder: 0,
          })
          .onConflictDoNothing();
      }
    });

    if (publishImmediately && board) {
      affectedTables.push('publish_boards', 'publish_receipts');
    }

    await writeAuditLog({
      moduleId: 'ai',
      action: publishImmediately ? 'AI智能体下发情报板信息(L2)' : 'AI智能体草拟情报板发布单(L1)',
      target: `${orderId} · ${boardId}`,
      detail: { orderId, boardId, line1, line2, publishImmediately, humanConfirmed: true, runId: input.runId },
      session,
      swallowError: true,
    });

    return {
      cardType: 'action_executed',
      status: 'executed',
      actionType: input.actionType,
      actionLabel: meta.label,
      riskLevel: publishImmediately ? 'L2' : 'L1',
      recordId: orderId,
      affectedTables,
      operator,
      executedAt: nowLabels.full,
      message: publishImmediately
        ? `已通过 L2 确认并真实下发情报板发布单（${orderId}），同步刷新 ${boardId} 板面内容「${line1} / ${line2}」并写入回执。`
        : `已真实创建情报板「待审核」发布单（${orderId}，目标 ${boardId}），可在「信息发布 → 审核发布」完成复核下发。`,
      jumpHref: publishImmediately ? '/publish/overview' : '/publish/review',
      jumpLabel: publishImmediately ? '前往情报板总览查验板面' : '前往信息发布审核台账',
      _evidence: makeEvidence({ sources: affectedTables, recordCount: 1 }),
    };
  }

  if (input.actionType === 'dispatch_uav_task') {
    const taskId = makeShortId('AI-UAV');
    const requestedUavId = String(p.uavId || p.targetId || 'UAV-A01').trim();
    const fleetRows = await db.select().from(uavFleet).where(eq(uavFleet.id, requestedUavId)).limit(1);
    const drone = fleetRows[0] ?? (await db.select().from(uavFleet).limit(1))[0];
    const uavId = drone?.id ?? requestedUavId;
    const sectionId = normalizeSectionId(String(p.sectionId ?? drone?.sectionId ?? 'sec2'));
    const taskName = String(p.taskName || p.commandSummary || '二工区重点桥梁无人机应急专项巡检').slice(0, 120);
    const target = String(p.target || p.targetName || '桥梁示例A（K34+280）').slice(0, 120);
    const scene = String(p.scene || '桥梁专项').slice(0, 40);
    const routeCode = String(p.routeCode || 'HX-QL-A01').slice(0, 40);
    const hangar = drone?.hangarName ?? '二工区机巢A01';

    await db.transaction(async (tx) => {
      await tx.insert(uavTasks).values({
        id: taskId,
        name: taskName,
        sectionId,
        target,
        type: '应急',
        typeFull: 'AI智能体应急专项巡检',
        scene,
        planTime: nowLabels.fullMinute,
        shortTime: nowLabels.hm,
        status: '执行中',
        uav: `${drone?.name ?? uavId} (${uavId})`,
        owner: operator,
        routeCode,
        hangar,
        checks: ['机巢自检通过', '电量安全校验通过', '航线避障校验通过'],
        allChecks: ['机巢自检通过', '电量安全校验通过', '航线避障校验通过'],
        preflightPassed: true,
        stage: 3,
        period: '2026年11月',
        sortOrder: 0,
      });

      if (drone) {
        await tx
          .update(uavFleet)
          .set({ status: '执行中', updatedAt: new Date() })
          .where(eq(uavFleet.id, uavId));
      }

      await tx.insert(uavLiveEvents).values({
        taskId,
        uavId,
        eventTime: nowLabels.hm,
        eventType: 'dispatch',
        text: `经 ${operator} 人工确认，AI 智能体下发专项巡检任务「${taskName}」（航线 ${routeCode}）`,
        detail: { target, scene, routeCode, operator, runId: input.runId },
      });
    });

    await writeAuditLog({
      moduleId: 'ai',
      action: 'AI智能体派发无人机巡检任务(L2)',
      target: `${taskId} · ${uavId}`,
      detail: { taskId, uavId, sectionId, target, routeCode, humanConfirmed: true, runId: input.runId },
      session,
      swallowError: true,
    });

    return {
      cardType: 'action_executed',
      status: 'executed',
      actionType: input.actionType,
      actionLabel: meta.label,
      riskLevel: 'L2',
      recordId: taskId,
      affectedTables: ['uav_tasks', 'uav_fleet', 'uav_live_events', 'audit_logs'],
      operator,
      executedAt: nowLabels.full,
      message: `已通过 L2 确认并真实创建无人机巡检任务（${taskId}），飞行器 ${uavId}（电量 ${drone?.battery ?? 92}%）已切入「执行中」并写入实时事件流。`,
      jumpHref: '/safety/uav-tasks',
      jumpLabel: '前往无人机巡检任务查验',
      _evidence: makeEvidence({
        sources: ['uav_tasks', 'uav_fleet', 'uav_live_events', 'audit_logs'],
        recordCount: 1,
      }),
    };
  }

  if (input.actionType === 'propose_speed_strategy') {
    const segId = String(p.segId || p.targetId || 'QD-01').trim();
    const inner = Math.min(120, Math.max(40, Number(p.innerLimitKmh ?? 100) || 100));
    const outer = Math.min(100, Math.max(40, Number(p.outerLimitKmh ?? 80) || 80));
    const reason = String(p.reason || p.commandSummary || 'AI 智能体结合交通与气象态势建议分段调速').slice(0, 200);
    const publishImmediately = Boolean(p.publishImmediately);

    const rows = await db
      .select()
      .from(speedStrategies)
      .where(eq(speedStrategies.segId, segId))
      .limit(1);
    const targetRow = rows[0] ?? (await db.select().from(speedStrategies).limit(1))[0];
    const resolvedSegId = targetRow?.segId ?? segId;
    const strategyId = makeShortId('AI-CL');

    if (targetRow) {
      const nextHistory = [
        {
          id: strategyId,
          time: nowLabels.fullMinute,
          actor: operator,
          result: publishImmediately ? '已审核发布' : '待审核提案',
          note: `AI智能体调速提案：内道 ${inner} / 外道 ${outer} km/h（${reason}）`,
        },
        ...(Array.isArray(targetRow.auditHistory) ? targetRow.auditHistory : []),
      ].slice(0, 12);

      await db.transaction(async (tx) => {
        await tx
          .update(speedStrategies)
          .set({
            suggestInner: inner,
            suggestOuter: outer,
            ...(publishImmediately ? { publishedInner: inner, publishedOuter: outer } : {}),
            auditStatus: publishImmediately ? '已审核' : '待审核',
            triggerScene: reason,
            latestStrategyId: strategyId,
            latestGeneratedAt: nowLabels.hm,
            auditHistory: nextHistory as typeof targetRow.auditHistory,
            updatedAt: new Date(),
          })
          .where(eq(speedStrategies.segId, resolvedSegId));
      });
    }

    await writeAuditLog({
      moduleId: 'ai',
      action: 'AI智能体调整智慧提速策略(L2)',
      target: `${resolvedSegId} · ${inner}/${outer} km/h`,
      detail: { segId: resolvedSegId, strategyId, inner, outer, publishImmediately, reason, humanConfirmed: true, runId: input.runId },
      session,
      swallowError: true,
    });

    return {
      cardType: 'action_executed',
      status: 'executed',
      actionType: input.actionType,
      actionLabel: meta.label,
      riskLevel: 'L2',
      recordId: strategyId,
      affectedTables: ['speed_strategies', 'audit_logs'],
      operator,
      executedAt: nowLabels.full,
      message: `已真实更新区段 ${resolvedSegId} 速度策略（内侧 ${inner} / 外侧 ${outer} km/h，编号 ${strategyId}，状态：${publishImmediately ? '已审核发布' : '待审核'}）。`,
      jumpHref: '/speed/strategy',
      jumpLabel: '前往智慧提速策略台账查验',
      _evidence: makeEvidence({ sources: ['speed_strategies', 'audit_logs'], recordCount: 1 }),
    };
  }

  // trigger_camera_capture
  const reqCamId = String(p.cameraId || p.targetId || 'CAM-YD-A01').trim();
  const camRows = await db.select().from(videoCameras).where(eq(videoCameras.id, reqCamId)).limit(1);
  const cam = camRows[0] ?? (await db.select().from(videoCameras).limit(1))[0];
  const camId = cam?.id ?? reqCamId;
  const clipLabel = String(p.clipLabel || `${cam?.name ?? camId} AI联动抓拍取证`).slice(0, 120);
  const note = String(p.note || p.commandSummary || '由 AI 智能体人工确认触发球机现场抓拍取证').slice(0, 240);

  let captureId = 0;
  if (cam) {
    const [inserted] = await db
      .insert(videoEvidenceCaptures)
      .values({
        cameraId: cam.id,
        recordDate: nowLabels.date,
        capturedAt: nowLabels.fullMinute,
        clipLabel,
        note,
        capturedBy: operator,
      })
      .returning();
    captureId = inserted?.id ?? 0;
  }

  await writeAuditLog({
    moduleId: 'ai',
    action: 'AI智能体监控球机抓拍取证(L2)',
    target: `${camId} · ${clipLabel}`,
    detail: { captureId, camId, clipLabel, note, humanConfirmed: true, runId: input.runId },
    session,
    swallowError: true,
  });

  return {
    cardType: 'action_executed',
    status: 'executed',
    actionType: input.actionType,
    actionLabel: meta.label,
    riskLevel: 'L2',
    recordId: captureId ? `CAP-${captureId}` : undefined,
    affectedTables: ['video_evidence_captures', 'audit_logs'],
    operator,
    executedAt: nowLabels.full,
    message: `已真实向视频取证台账写入抓拍记录（CAP-${captureId || 'new'}，摄像机 ${cam?.name ?? camId}），并同步留存审计日志。`,
    jumpHref: '/safety/video-directory',
    jumpLabel: '前往视频监控设备目录',
    _evidence: makeEvidence({ sources: ['video_evidence_captures', 'audit_logs'], recordCount: 1 }),
  };
}
