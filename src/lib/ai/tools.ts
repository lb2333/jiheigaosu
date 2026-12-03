import { tool } from 'ai';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { focusItems, poiObjects, workSections } from '@/db/schema';
import type { AuthSession } from '@/lib/api/auth-guard';
import { runQueryDomainData, runResolvePlatformRoute } from '@/lib/ai/tools/domain-query';
import { runQueryObjectPanorama } from '@/lib/ai/tools/panorama';
import { runAggregateSmartAlerts } from '@/lib/ai/tools/smart-alerts';
import { runAnalyzeSpecialTopic } from '@/lib/ai/tools/special-analysis';
import { runComposeExhibitionTour, runFlyCesiumCamera } from '@/lib/ai/tools/exhibition';
import { runBuildWorkflowGuide, runPushTodoTask } from '@/lib/ai/tools/workflow';
import { runExecuteDeviceControl } from '@/lib/ai/tools/device-control';
import { runSearchKnowledgeBase } from '@/lib/ai/tools/knowledge';
import { runSaveAgentMemory } from '@/lib/ai/tools/memory';
import { buildActionDraftCard } from '@/lib/ai/tools/real-actions';

export function createJiheiAiTools(
  session?: AuthSession,
  opts?: { runId?: string; threadId?: string }
) {
  return {
    querySectionProgress: tool({
      description: '查询吉黑高速明水至北安段一至六工区的施工进度、质量合格率、安全管控指标',
      inputSchema: z.object({
        sectionId: z
          .enum(['all', 'sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'sec6'])
          .default('all')
          .describe('工区编号，all 代表全线汇总'),
      }),
      execute: async ({ sectionId }) => {
        if (sectionId === 'all') {
          const rows = await db.select().from(workSections).orderBy(asc(workSections.sortOrder));
          return {
            scope: '全线六工区汇总',
            sections: rows.map((r) => ({
              id: r.id,
              name: r.name,
              stakeRange: r.stakeRange,
              subgradePct: r.progressMetrics[0],
              bridgePct: r.progressMetrics[1],
              pavementPct: r.progressMetrics[2],
              yardPct: r.progressMetrics[3],
            })),
          };
        }
        const rows = await db
          .select()
          .from(workSections)
          .where(eq(workSections.id, sectionId))
          .limit(1);
        if (!rows.length) return { error: '未找到指定工区' };
        const r = rows[0];
        return {
          id: r.id,
          name: r.name,
          stakeRange: r.stakeRange,
          progressMetrics: r.progressMetrics,
          qualityMetrics: r.qualityMetrics,
          safetyMetrics: r.safetyMetrics,
        };
      },
    }),

    queryFocusIssues: tool({
      description: '查询重点关注事项，包括本月关键节点、待协同问题、跨工区协同事项',
      inputSchema: z.object({
        category: z
          .enum(['all', 'nodes', 'issues', 'collab'])
          .default('all')
          .describe('事项分类'),
      }),
      execute: async ({ category }) => {
        const rows =
          category === 'all'
            ? await db.select().from(focusItems).orderBy(asc(focusItems.sortOrder))
            : await db
                .select()
                .from(focusItems)
                .where(eq(focusItems.category, category))
                .orderBy(asc(focusItems.sortOrder));
        return { count: rows.length, items: rows };
      },
    }),

    queryPoiDetail: tool({
      description: '查询桥梁示例A、梁场示例A、拌合站示例A等重点工程详细信息与归档资料',
      inputSchema: z.object({
        poiId: z.enum(['bridgeA', 'beamYardA', 'batchPlantA']).describe('重点工程 ID'),
      }),
      execute: async ({ poiId }) => {
        const rows = await db.select().from(poiObjects).where(eq(poiObjects.id, poiId)).limit(1);
        if (!rows.length) return { error: '未找到工程对象' };
        return rows[0];
      },
    }),

    queryDomainData: tool({
      description:
        '自然语言检索平台13大模块真实数据明细（含进度、计量、质量、安全、无人机、视频、全周期人机料、提速、发布、保通、环境、黑土地及13运营预留框架）并返回结构化数据卡片与合法跳转链接',
      inputSchema: z.object({
        domain: z.enum([
          'progress',
          'quality',
          'safety',
          'environment',
          'staff',
          'machine',
          'material',
          'measure',
          'uav',
          'video',
          'speed',
          'publish',
          'traffic',
          'blacksoil',
          'operations',
        ]),
        sectionId: z
          .enum(['all', 'sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'sec6'])
          .optional()
          .describe('可选工区筛选'),
        keyword: z.string().optional().describe('可选关键词筛选'),
        onlyAbnormal: z.boolean().optional().describe('是否仅筛选异常或未闭环项'),
      }),
      execute: async (input) => runQueryDomainData(input),
    }),

    queryObjectPanorama: tool({
      description:
        '跨模块数据关联穿透：以工区、桩号或重点结构物（如二工区、K34+280、桥梁示例A、梁场示例A、拌合站示例A）为主线，联查进度、质量、安全、计量、备料、环境6维全景数据',
      inputSchema: z.object({
        target: z.string().describe('工区名、工区ID、桩号或重点结构物名称'),
      }),
      execute: async ({ target }) => runQueryObjectPanorama({ target }),
    }),

    aggregateSmartAlerts: tool({
      description:
        '智能预警与解读：汇总全线或指定工区的滞后节点、超期安全隐患、待核实视频AI告警、质量预警、备料缺口/隔离批次与灾害天气预警，并给出原因解读、责任人和处置入口',
      inputSchema: z.object({
        sectionId: z
          .enum(['all', 'sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'sec6'])
          .optional(),
        domain: z.string().optional().describe('可选预警域过滤，如 安全、质量、备料、进度、天气'),
      }),
      execute: async (input) => runAggregateSmartAlerts(input),
    }),

    analyzeSpecialTopic: tool({
      description:
        '专项智能分析：对梁场(beam_yard)、质量(quality)、进度(progress)、备料(material)四个专项深入剖析，讲清好在哪、差在哪、原因是什么及处置建议',
      inputSchema: z.object({
        topic: z.enum(['beam_yard', 'quality', 'progress', 'material']),
        sectionId: z
          .enum(['all', 'sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'sec6'])
          .optional(),
      }),
      execute: async (input) => runAnalyzeSpecialTopic(input),
    }),

    searchKnowledgeBase: tool({
      description:
        '检索平台内置及用户上传的工程施工规范、质量标准、安全制度、黑土地保护要点与极端天气应急预案，返回带精确条款编号的引用依据',
      inputSchema: z.object({
        query: z.string().describe('规范或预案检索关键词，如 强降雨 情报板、箱梁 张拉 压浆、冬施 温度、黑土地 表土剥离'),
        category: z
          .enum(['all', '施工规范', '应急预案', '质量标准', '安全制度', '黑土环保'])
          .optional(),
        limit: z.number().int().min(1).max(6).optional(),
      }),
      execute: async (input) => runSearchKnowledgeBase(input),
    }),

    saveAgentMemory: tool({
      description:
        '当用户明确要求记住某项个人偏好、重点盯控工区/结构物或工程管理常驻规则时，将其持久化写入长期记忆库',
      inputSchema: z.object({
        content: z.string().min(4).max(300).describe('需要记住的简洁规则或偏好'),
        category: z
          .enum(['preference', 'standing_rule', 'lesson_learned', 'focus_entity'])
          .default('preference'),
        scope: z.enum(['user', 'project']).default('user'),
      }),
      execute: async (input) =>
        runSaveAgentMemory({
          ...input,
          threadId: opts?.threadId,
          session,
        }),
    }),

    draftBusinessAction: tool({
      description:
        '为真实业务表写入或现场设备控制生成可编辑的人工确认草稿卡片（L1/L2门禁）。支持：新建安全隐患单(create_safety_hazard)、发起质量复检单(dispatch_quality_issue)、派发环境核查单(create_env_inspection)、推送重点待办(push_todo_task)、草拟/下发情报板(draft_vms_publish)、派发无人机巡检任务(dispatch_uav_task)、调整区段限速策略(propose_speed_strategy)、监控球机抓拍取证(trigger_camera_capture)。前端展示可编辑表单，由操作员人工确认后真实事务写库。',
      inputSchema: z.object({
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
        summary: z.string().describe('给操作员看的动作摘要说明'),
        defaultValues: z
          .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
          .describe('预填表单字段默认值，如 sectionId、location、title、line1、line2、uavId、innerLimitKmh 等'),
      }),
      execute: async ({ actionType, summary, defaultValues }) =>
        buildActionDraftCard({
          actionType,
          summary,
          defaultValues,
          runId: opts?.runId,
        }),
    }),

    composeExhibitionTour: tool({
      description:
        '展厅讲解与汇报导览：根据最新台账编排多幕数字讲解词，并绑定三维沙盘视角供导览切换与语音播报',
      inputSchema: z.object({
        theme: z
          .enum(['overview', 'sec2_highlights', 'quality_safety', 'smart_highway'])
          .default('overview'),
        sectionId: z.string().optional(),
      }),
      execute: async (input) => runComposeExhibitionTour(input),
    }),

    buildWorkflowGuide: tool({
      description:
        '业务办理引导：为安全隐患整改(hazard_rectify)、进度报表上传(progress_report)、备料日报核对(material_report)、质量预警复检(quality_review)提供分步指引与真实待办单据',
      inputSchema: z.object({
        workflowType: z.enum([
          'hazard_rectify',
          'progress_report',
          'material_report',
          'quality_review',
        ]),
        sectionId: z
          .enum(['all', 'sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'sec6'])
          .optional(),
      }),
      execute: async (input) => runBuildWorkflowGuide(input),
    }),

    pushTodoTask: tool({
      description: '将重点待办事项推送至平台「重点关注」台账（需人工确认并受权限控制）',
      inputSchema: z.object({
        title: z.string().min(2).max(120),
        sectionName: z.string().default('二工区'),
        dueDate: z.string().default('2026-12-05'),
        category: z.enum(['nodes', 'issues', 'collab']).default('issues'),
        statusTone: z.enum(['warn', 'info']).default('warn'),
      }),
      execute: async (input) =>
        runPushTodoTask({
          ...input,
          session,
        }),
    }),

    requestDeviceControl: tool({
      description:
        '向无人机、情报板VMS、智慧提速限速策略或监控球机下发设备控制指令（高危控制操作，必须先经人工确认再执行并真实写入业务台账和审计日志）',
      inputSchema: z.object({
        deviceType: z.enum(['uav_patrol', 'vms_publish', 'speed_limit', 'camera_capture']),
        targetId: z.string().describe('目标设备或区段ID，如 UAV-A01、VMS-BT-A01、QD-01、CAM-YD-A01'),
        targetName: z.string().describe('设备名称或点位名称'),
        commandSummary: z.string().describe('控制指令简要说明'),
        parameters: z
          .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
          .default({}),
        sectionId: z.string().optional(),
      }),
      execute: async (input) =>
        runExecuteDeviceControl({
          ...input,
          session,
        }),
    }),

    flyCesiumCamera: tool({
      description: '联动前端 Cesium 三维地球飞行定位到指定工区、重点POI或数字漫游站点',
      inputSchema: z.object({
        targetType: z.enum(['overview', 'section', 'poi', 'roamingStation']),
        targetId: z.string().describe('如 overview、sec2、bridgeA、beamYardA、batchPlantA、ic_mingshui'),
        label: z.string(),
      }),
      execute: async (input) => runFlyCesiumCamera(input),
    }),

    resolvePlatformRoute: tool({
      description:
        '根据模块名或页面需求解析为平台内经过白名单校验的合法跳转卡片（严禁返回未校验路由）',
      inputSchema: z.object({
        moduleOrQuery: z.string().describe('模块ID或页面中文描述，如 黑土地影像对比、进度报表、智慧梁场、智能体中心'),
        subPageId: z.string().optional(),
        reason: z.string().optional(),
      }),
      execute: async (input) => runResolvePlatformRoute(input),
    }),
  };
}

export const jiheiAiTools = createJiheiAiTools();
export type JiheiAiToolSet = ReturnType<typeof createJiheiAiTools>;
