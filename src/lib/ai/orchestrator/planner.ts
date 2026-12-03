import type { StoredPageContext } from '@/db/schema';
import {
  routeSpecialists,
  SPECIALIST_REGISTRY,
} from '@/lib/ai/orchestrator/specialists';
import type { AgentPlanCard, AgentPlanStep, SpecialistId } from '@/lib/ai/types';

export function buildAgentPlan(params: {
  runId: string;
  query: string;
  scenario: string;
  engineMode: 'remote-llm' | 'local-playbook';
  memoryCount: number;
  pageContext?: StoredPageContext | null;
}): {
  planCard: AgentPlanCard;
  primarySpecialist: SpecialistId;
  secondarySpecialists: SpecialistId[];
  isCompound: boolean;
} {
  const q = params.query.trim();
  const routing = routeSpecialists({
    query: q,
    scenario: params.scenario,
    pageContext: params.pageContext,
  });

  const primaryDef = SPECIALIST_REGISTRY[routing.primary];
  const allSpecIds: SpecialistId[] = [routing.primary, ...routing.secondary];
  const specialists = allSpecIds.map((id) => ({
    id,
    label: SPECIALIST_REGISTRY[id].label,
  }));

  const steps: AgentPlanStep[] = [];
  let stepNo = 1;

  // Step 1: Context & Query Intent Analysis
  steps.push({
    stepNo: stepNo++,
    title: '解析任务目标、页面上下文与项目记忆',
    specialist: routing.primary,
    specialistLabel: primaryDef.label,
    toolName: 'context_planner',
    riskLevel: 'L0',
    status: 'done',
    summary: `主责：${primaryDef.label}${
      routing.secondary.length
        ? `；协同：${routing.secondary.map((s) => SPECIALIST_REGISTRY[s].label).join('、')}`
        : ''
    }`,
  });

  // Step 2: Live PostgreSQL Data Retrieval
  if (/全景|穿透|桥梁示例|梁场示例|拌合站示例/.test(q)) {
    steps.push({
      stepNo: stepNo++,
      title: '跨模块 6 维工程台账全景穿透查库',
      specialist: routing.primary,
      specialistLabel: primaryDef.label,
      toolName: 'queryObjectPanorama',
      riskLevel: 'L0',
      status: 'running',
    });
  } else if (/预警|告警|滞后|超期|风险|异常|体检|巡检/.test(q)) {
    steps.push({
      stepNo: stepNo++,
      title: '多域实时台账与风险预警联查归因',
      specialist: routing.primary,
      specialistLabel: primaryDef.label,
      toolName: 'aggregateSmartAlerts',
      riskLevel: 'L0',
      status: 'running',
    });
  } else if (/展厅|讲解|导览|汇报/.test(q)) {
    steps.push({
      stepNo: stepNo++,
      title: '汇总全线实时成果并编排多幕三维导览',
      specialist: 'exhibition_3d',
      specialistLabel: SPECIALIST_REGISTRY.exhibition_3d.label,
      toolName: 'composeExhibitionTour',
      riskLevel: 'L0',
      status: 'running',
    });
  } else {
    steps.push({
      stepNo: stepNo++,
      title: '检索业务域 PostgreSQL 实时台账数据',
      specialist: routing.primary,
      specialistLabel: primaryDef.label,
      toolName: 'queryDomainData',
      riskLevel: 'L0',
      status: 'running',
    });
  }

  // Optional Step 3: Engineering Standards / Emergency Plan RAG
  if (/规范|标准|预案|条文|依据|规程|降雨|暴雨|大风|冬施|张拉|压浆|黑土|隔离|限速/.test(q)) {
    const kbSpec = routing.secondary.includes('safety_env')
      ? 'safety_env'
      : routing.primary;
    steps.push({
      stepNo: stepNo++,
      title: '检索工程规范与应急预案条款依据（RAG）',
      specialist: kbSpec,
      specialistLabel: SPECIALIST_REGISTRY[kbSpec].label,
      toolName: 'searchKnowledgeBase',
      riskLevel: 'L0',
      status: 'pending',
    });
  }

  // Optional Step 4: L1 / L2 Write / Control Gate
  if (/新建隐患|创建隐患|派发隐患|发起质量|质量复检单|环保核查|环境核查|草拟|情报板|发布单|推送待办|督办/.test(q)) {
    const actSpec: SpecialistId = /情报板|vms/.test(q.toLowerCase()) ? 'device_traffic' : routing.primary;
    steps.push({
      stepNo: stepNo++,
      title: '生成可编辑业务单据草稿（L1 人工确认）',
      specialist: actSpec,
      specialistLabel: SPECIALIST_REGISTRY[actSpec].label,
      toolName: 'draftBusinessAction',
      riskLevel: 'L1',
      status: 'pending',
    });
  }

  if (/起飞|无人机.*巡检|无人机.*复核|派飞|调整.*限速|抓拍|球机|下发.*情报板/.test(q)) {
    steps.push({
      stepNo: stepNo++,
      title: '生成现场设备受控指令（L2 RBAC 强确认）',
      specialist: 'device_traffic',
      specialistLabel: SPECIALIST_REGISTRY.device_traffic.label,
      toolName: 'draftBusinessAction',
      riskLevel: 'L2',
      status: 'pending',
    });
  }

  const pageContextLabel = params.pageContext?.moduleName
    ? `${params.pageContext.moduleName}${params.pageContext.subPageName ? ` · ${params.pageContext.subPageName}` : ''}`
    : undefined;

  return {
    planCard: {
      cardType: 'agent_plan',
      runId: params.runId,
      goal: q.slice(0, 140),
      engineMode: params.engineMode,
      primarySpecialist: routing.primary,
      primarySpecialistLabel: primaryDef.label,
      specialists,
      memoryCount: params.memoryCount,
      pageContextLabel,
      steps,
    },
    primarySpecialist: routing.primary,
    secondarySpecialists: routing.secondary,
    isCompound: routing.isCompound,
  };
}
