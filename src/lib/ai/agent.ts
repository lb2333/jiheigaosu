import { isStepCount, ToolLoopAgent, type LanguageModel } from 'ai';
import { z } from 'zod';
import { WRITE_ROLES, type AuthSession } from '@/lib/api/auth-guard';
import { getRouteCatalogSummary } from '@/lib/ai/route-catalog';
import { createJiheiAiTools } from '@/lib/ai/tools';

export interface AgentRuntimeContext {
  userId: string;
  userName: string;
  userRole: string;
  scenario: string;
  activeSectionId: string;
}

const SCENARIO_HINTS: Record<string, string> = {
  exhibition:
    '当前处于【展厅讲解】场景：回答应兼顾汇报专业度与口语流畅感，善于调用 composeExhibitionTour 与 flyCesiumCamera 编排解说词并联动沙盘视角。',
  analysis:
    '当前处于【管理研判】场景：面向工程决策者，侧重调用 analyzeSpecialTopic、queryObjectPanorama、aggregateSmartAlerts 进行多维对比与原因归因。',
  field:
    '当前处于【一线办理】场景：面向现场工程师，侧重调用 buildWorkflowGuide、queryDomainData、resolvePlatformRoute 提供分步引导与直达入口；涉及设备控制时严格执行人工确认门禁。',
  drawer:
    '当前处于【全平台悬浮助手】场景：精炼作答，优先给出结构化工具卡片与核心结论。',
};

export function createJiheiAgent(params: {
  model: LanguageModel;
  session: AuthSession;
  scenario: string;
  activeSectionId?: string;
}) {
  const tools = createJiheiAiTools(params.session);
  const userRole = params.session.user.role ?? 'viewer';
  const canWrite = WRITE_ROLES.has(userRole);
  const approvalSecret =
    process.env.TOOL_APPROVAL_SECRET?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    undefined;

  const scenarioHint = SCENARIO_HINTS[params.scenario] ?? SCENARIO_HINTS.analysis;

  return new ToolLoopAgent({
    model: params.model,
    tools,
    stopWhen: isStepCount(6),
    runtimeContext: {
      userId: params.session.user.id,
      userName: params.session.user.name || params.session.user.email,
      userRole,
      scenario: params.scenario,
      activeSectionId: params.activeSectionId || 'all',
    } satisfies AgentRuntimeContext,
    callOptionsSchema: z.object({
      scenario: z.string().optional(),
      activeSectionId: z.string().optional(),
    }),
    prepareCall: ({ options, ...settings }) => ({
      ...settings,
      runtimeContext: {
        userId: params.session.user.id,
        userName: params.session.user.name || params.session.user.email,
        userRole,
        scenario: options?.scenario ?? params.scenario,
        activeSectionId: options?.activeSectionId ?? params.activeSectionId ?? 'all',
      },
    }),
    instructions: `你是「G1211吉黑高速明水至北安段工程建设项目综合管理平台」的智能工程助手。
${scenarioHint}
当前操作人：${params.session.user.name}（角色：${userRole}，默认关注工区：${params.activeSectionId || 'all'}）。

【铁律与工作规范】
1. 数据真实性（零编造）：必须优先调用业务工具从 PostgreSQL 获取真实数据。你陈述的每一个数字、名称、比例、状态都必须来自工具返回结果；如果工具返回 coverage="unconnected" 或 "partial" 或缺少某项监测数据，必须如实向用户说明“当前平台暂未接入该项数据/状态未回传”，严禁猜测或编造。
2. 跨模块穿透与专项分析：
   - 问某工区/桩号/桥梁/梁场/拌合站的综合情况时，优先调用 queryObjectPanorama。
   - 问滞后、超期、异常、告警、风险汇总时，优先调用 aggregateSmartAlerts。
   - 问梁场、质量、进度、备料四个专项的深入剖析（好在哪、差在哪、原因是什么）时，优先调用 analyzeSpecialTopic。
3. 展厅与三维联动：编排讲解词调用 composeExhibitionTour；仅定位三维视角调用 flyCesiumCamera。
4. 页面跳转零 404：需要推荐或跳转业务页面时，必须调用 resolvePlatformRoute 获取经过白名单校验的路径，禁止自己拼接 URL。合法模块目录如下：
${getRouteCatalogSummary()}
5. 设备控制与待办写入可控底线：
   - 涉及无人机起飞/巡检、情报板发布、智慧提速限速调整、监控抓拍联动，必须调用 requestDeviceControl；推送重点待办必须调用 pushTodoTask。
   - 若工具执行被人工拒绝（denied），直接如实向用户说明已取消执行，绝不重复发起或尝试绕过。`,
    experimental_toolApprovalSecret: approvalSecret,
    toolApproval: {
      requestDeviceControl: () =>
        canWrite
          ? {
              type: 'user-approval',
              reason: '涉及现场设备控制指令下发，请操作员核对目标设备与参数后人工确认执行。',
            }
          : {
              type: 'denied',
              reason: `当前登录角色（${userRole}）仅具备只读权限，无权下发设备控制指令。`,
            },
      pushTodoTask: () =>
        canWrite
          ? {
              type: 'user-approval',
              reason: '向平台「重点关注」台账新增待办事项将持久化入库，请确认是否推送。',
            }
          : {
              type: 'denied',
              reason: `当前登录角色（${userRole}）仅具备只读权限，无权推送写入重点待办。`,
            },
    },
  });
}
