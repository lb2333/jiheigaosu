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

export function createJiheiAiTools(session?: AuthSession) {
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
        '自然语言检索平台14个业务模块真实数据明细（进度、质量、安全、环境、人员、机械、备料、计量、无人机、视频、智慧提速、信息发布、施工保通、黑土地保护）并返回结构化数据卡片与合法跳转链接',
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
        '向无人机、情报板VMS、智慧提速限速策略或监控球机下发设备控制指令（高危控制操作，必须先经人工确认再执行并记录审计日志）',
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
        moduleOrQuery: z.string().describe('模块ID或页面中文描述，如 黑土地影像对比、进度报表、智慧梁场'),
        subPageId: z.string().optional(),
        reason: z.string().optional(),
      }),
      execute: async (input) => runResolvePlatformRoute(input),
    }),
  };
}

export const jiheiAiTools = createJiheiAiTools();
export type JiheiAiToolSet = ReturnType<typeof createJiheiAiTools>;
