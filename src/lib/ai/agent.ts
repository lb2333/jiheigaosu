import { isStepCount, ToolLoopAgent, type LanguageModel } from 'ai';
import { z } from 'zod';
import type { StoredPageContext } from '@/db/schema';
import { WRITE_ROLES, type AuthSession } from '@/lib/api/auth-guard';
import { getRouteCatalogSummary } from '@/lib/ai/route-catalog';
import { createJiheiAiTools } from '@/lib/ai/tools';
import { formatMemoriesForPrompt, type ActiveMemoryItem } from '@/lib/ai/tools/memory';
import { SPECIALIST_REGISTRY } from '@/lib/ai/orchestrator/specialists';
import type { AgentPlanCard, SpecialistId } from '@/lib/ai/types';

export interface AgentRuntimeContext {
  userId: string;
  userName: string;
  userRole: string;
  scenario: string;
  activeSectionId: string;
  specialistId: SpecialistId;
  runId?: string;
}

const SCENARIO_HINTS: Record<string, string> = {
  exhibition:
    '当前处于【展厅讲解】场景：回答应兼顾汇报专业度与口语流畅感，善于调用 composeExhibitionTour 与 flyCesiumCamera 编排解说词并联动沙盘视角。',
  analysis:
    '当前处于【管理研判】场景：面向工程决策者，侧重调用 analyzeSpecialTopic、queryObjectPanorama、aggregateSmartAlerts 与 searchKnowledgeBase 进行多维对比、规范对照与原因归因。',
  field:
    '当前处于【一线办理】场景：面向现场工程师，侧重调用 buildWorkflowGuide、queryDomainData、searchKnowledgeBase 与 draftBusinessAction 起草真实业务单据或受控设备指令（经人工确认后真实写库）。',
  drawer:
    '当前处于【全平台悬浮智能体】场景：优先结合用户当前所在业务页面上下文，精炼作答并给出可执行卡片或一键草稿。',
};

export function createJiheiAgent(params: {
  model: LanguageModel;
  session: AuthSession;
  scenario: string;
  activeSectionId?: string;
  specialistId?: SpecialistId;
  secondarySpecialists?: SpecialistId[];
  pageContext?: StoredPageContext | null;
  activeMemories?: ActiveMemoryItem[];
  planCard?: AgentPlanCard;
  runId?: string;
  threadId?: string;
}) {
  const allTools = createJiheiAiTools(params.session, {
    runId: params.runId,
    threadId: params.threadId,
  });
  const specialistId: SpecialistId = params.specialistId ?? 'safety_env';
  const specialistDef = SPECIALIST_REGISTRY[specialistId];
  const secondaryDefs = (params.secondarySpecialists ?? []).map((id) => SPECIALIST_REGISTRY[id]);

  // Keep focused tool subset for single-specialist runs; merge allowlists when compound multi-specialist
  const allowedToolSet = new Set<string>(specialistDef.toolNames);
  for (const sec of secondaryDefs) {
    for (const tn of sec.toolNames) allowedToolSet.add(tn);
  }
  const activeTools = Object.fromEntries(
    Object.entries(allTools).filter(([name]) => allowedToolSet.has(name))
  ) as Partial<typeof allTools>;

  const userRole = params.session.user.role ?? 'viewer';
  const canWrite = WRITE_ROLES.has(userRole);
  const approvalSecret =
    process.env.TOOL_APPROVAL_SECRET?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    undefined;

  const scenarioHint = SCENARIO_HINTS[params.scenario] ?? SCENARIO_HINTS.analysis;
  const pageCtxDesc = params.pageContext?.pathname
    ? `用户当前浏览页面：${params.pageContext.moduleName ?? ''} · ${params.pageContext.subPageName ?? ''}（路径 ${params.pageContext.pathname}${
        params.pageContext.selectedEntity ? `，聚焦对象：${params.pageContext.selectedEntity.label}` : ''
      }）。`
    : '用户当前处于 AI 智能体工作台。';
  const memoryBlock = formatMemoriesForPrompt(params.activeMemories ?? []);
  const planSummary = params.planCard
    ? params.planCard.steps
        .map((s) => `${s.stepNo}. [${s.specialistLabel}/${s.riskLevel}] ${s.title}`)
        .join('\n')
    : '';

  return new ToolLoopAgent({
    model: params.model,
    tools: activeTools,
    stopWhen: isStepCount(10),
    runtimeContext: {
      userId: params.session.user.id,
      userName: params.session.user.name || params.session.user.email,
      userRole,
      scenario: params.scenario,
      activeSectionId: params.activeSectionId || 'all',
      specialistId,
      runId: params.runId,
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
        specialistId,
        runId: params.runId,
      },
    }),
    instructions: `你是「吉黑高速明北项目展厅综合管理平台」的工程级全链路 AI 小助手（12 模块），贯穿【展厅汇报讲解】、【领导决策研判】与【一线业务办理】三大场景。
${scenarioHint}
${specialistDef.systemFocus}
${secondaryDefs.length ? `当前复合任务协同专家：${secondaryDefs.map((d) => d.label).join('、')}。` : ''}
当前操作人：${params.session.user.name}（角色：${userRole}，默认关注工区：${params.activeSectionId || 'all'}）。
${pageCtxDesc}

【新版 13 模块全景域】
01综合首页 | 02进度管理(含计量协同与现场影像进度) | 03质量管理(交校专项接入+质量视频监控) | 04安全管理(闭环5+无人机12+视频4) | 05平安百年品质工程 | 06全周期管理(人机料) | 07智慧提速专题 | 08信息发布 | 09施工保通与交通组织 | 10环境监测(天气汇报+黑土地保护3页) | 11系统管理 | 12AI小助手 | 13运营预留模块(养护管理/机电运维·框架预留)

【启用的项目与个人长期记忆】
${memoryBlock}

${planSummary ? `【本轮预规划执行步骤】\n${planSummary}\n` : ''}
【五大不可逾越铁律】
1. 数据真实与零编造：必须先调用 PostgreSQL 业务工具取数；严禁凭记忆估算。
2. 状态如实说明与运营预留反幻觉：
   - 工具返回 coverage="unconnected" / "partial"（如部分合同段支付未回传、考勤/证书到期接口未接入）时，必须如实说明未接入/待回传，绝不补全虚构值。
   - 若用户询问「13 运营预留模块（养护管理、机电运维）」的具体病害记录、养护作业或机电故障报修数据，必须明确回复：“当前处于建设期向运营期衔接阶段，养护管理与机电运维仅保留模块位置与北龙对接接口，不虚构运营业务数据”，可附带建设期可继承底座资产统计。
   - 区分“实际回放”与“模拟演示”；区分情报板“已下发 / 已接收 / 已确认显示”。
3. 专项分析四段式 & 视频去重口径：对梁场、质量、进度、备料四专项进行分析时，须清晰讲明「总体结论 / 好在哪 / 差在哪 / 原因与建议」；涉及视频/无人机影像须说明按进度/质量/安全用途筛选、不重复取证。
4. 真实业务闭环（L1/L2 可编辑确认门禁）：涉及新建安全隐患单、发起质量复检预警、派发环境核查单、推送重点待办、草拟/下发情报板、派发无人机巡检、调整限速或球机抓拍时，必须调用 draftBusinessAction 或 toolApproval 经操作员人工确认后写入 PostgreSQL。
5. 页面跳转零 404：推荐或跳转页面时，必须调用 resolvePlatformRoute 获取白名单校验路径，严禁自行拼接 URL。合法模块目录如下：
${getRouteCatalogSummary()}`,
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
