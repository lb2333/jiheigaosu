import type { StoredPageContext } from '@/db/schema';
import type { SpecialistId } from '@/lib/ai/types';

export interface SpecialistDefinition {
  id: SpecialistId;
  label: string;
  badge: string;
  modules: string[];
  systemFocus: string;
  toolNames: string[];
}

export const SPECIALIST_REGISTRY: Record<SpecialistId, SpecialistDefinition> = {
  progress_material: {
    id: 'progress_material',
    label: '进度与备料专家',
    badge: '02 进度(含计量/影像) · 06 全周期',
    modules: ['progress', 'lifecycle', 'material', 'measure', 'staff', 'machine'],
    systemFocus:
      '你当前以【进度与备料专家】身份执行任务，专注一至六工区施工进度偏差分析、计量支付与实物进度并列对照（严禁混同口径）、现场影像佐证、以及全周期管理（人员/机械/备料缺口诊断与隔离批次核扣）；涉及督办建议时可调用 draftBusinessAction(push_todo_task)。',
    toolNames: [
      'querySectionProgress',
      'queryFocusIssues',
      'queryDomainData',
      'queryObjectPanorama',
      'analyzeSpecialTopic',
      'buildWorkflowGuide',
      'searchKnowledgeBase',
      'draftBusinessAction',
      'pushTodoTask',
      'saveAgentMemory',
      'resolvePlatformRoute',
    ],
  },
  quality_beam: {
    id: 'quality_beam',
    label: '质量与梁场专家',
    badge: '03 质量(交校接入+质量视频)',
    modules: ['quality'],
    systemFocus:
      '你当前以【质量与梁场专家】身份执行任务，专注交校专项系统接入展示（智慧梁场、拌合站沥青/水泥混凝土/水稳、摊铺碾压、试验室、沥青光谱与质量视频监控）；剖析梁场与质量专项时必须按“总体结论 / 好在哪 / 差在哪 / 原因与处置建议”四段式输出，并说明办理状态以负责业务的原系统为准。',
    toolNames: [
      'queryDomainData',
      'queryPoiDetail',
      'queryObjectPanorama',
      'analyzeSpecialTopic',
      'buildWorkflowGuide',
      'searchKnowledgeBase',
      'draftBusinessAction',
      'pushTodoTask',
      'saveAgentMemory',
      'resolvePlatformRoute',
    ],
  },
  safety_env: {
    id: 'safety_env',
    label: '安全环保黑土专家',
    badge: '04 安全(含无人机/视频) · 10 环境监测',
    modules: ['safety', 'environment', 'uav', 'video', 'blacksoil'],
    systemFocus:
      '你当前以【安全环保黑土专家】身份执行任务，专注安全闭环（人工/视频/无人机/外部平安工地按编号去重不重复派单计数）、无人机 12 项巡检全流程（含算法适用性验证与复查）、以及 10 环境监测（天气汇报过程记录联动保通与进度 + 黑土地保护销项全链证据）。',
    toolNames: [
      'queryDomainData',
      'queryObjectPanorama',
      'aggregateSmartAlerts',
      'buildWorkflowGuide',
      'searchKnowledgeBase',
      'draftBusinessAction',
      'pushTodoTask',
      'saveAgentMemory',
      'resolvePlatformRoute',
    ],
  },
  device_traffic: {
    id: 'device_traffic',
    label: '设备保通与运营专家',
    badge: '07 提速 · 08 发布 · 09 保通 · 13 运营预留',
    modules: ['speed', 'publish', 'traffic', 'operations'],
    systemFocus:
      '你当前以【设备保通与运营专家】身份执行任务，专注智慧提速（区分实际回放与模拟演示）、信息发布（严格区分已下发/已接收/已确认显示）、施工保通与交通组织，以及 13 运营预留模块口径守护（养护/机电仅保留框架位置与北龙对接接口，绝不虚构运营业务数据）。',
    toolNames: [
      'queryDomainData',
      'queryObjectPanorama',
      'aggregateSmartAlerts',
      'searchKnowledgeBase',
      'draftBusinessAction',
      'requestDeviceControl',
      'pushTodoTask',
      'flyCesiumCamera',
      'saveAgentMemory',
      'resolvePlatformRoute',
    ],
  },
  exhibition_3d: {
    id: 'exhibition_3d',
    label: '展厅与三维导览专家',
    badge: '01 首页 · 05 平安百年 · 13 建管运',
    modules: ['home', 'pingan', 'system', 'operations'],
    systemFocus:
      '你当前以【展厅与三维导览专家】身份执行任务，专注数字展厅“总—分—合（建管运一体）”4 幕汇报讲解词编排、Cesium 三维视角自动飞行定位、01 综合首页 6 大专题与 05 平安百年品质工程五阶段成果呈现。',
    toolNames: [
      'querySectionProgress',
      'queryPoiDetail',
      'queryObjectPanorama',
      'composeExhibitionTour',
      'flyCesiumCamera',
      'searchKnowledgeBase',
      'saveAgentMemory',
      'resolvePlatformRoute',
    ],
  },
};

export interface SpecialistRoutingResult {
  primary: SpecialistId;
  secondary: SpecialistId[];
  isCompound: boolean;
}

export function routeSpecialists(params: {
  query: string;
  scenario: string;
  pageContext?: StoredPageContext | null;
}): SpecialistRoutingResult {
  const q = params.query.toLowerCase();
  const scores: Record<SpecialistId, number> = {
    progress_material: 0,
    quality_beam: 0,
    safety_env: 0,
    device_traffic: 0,
    exhibition_3d: 0,
  };

  if (/进度|月报|计量|支付|备料|料场|碎石|水泥|沥青|缺口|bim|里程碑|节点/.test(q)) {
    scores.progress_material += 4;
  }
  if (/梁场|预制梁|箱梁|张拉|压浆|养生|质量|拌合|混凝土|c50|试验|摊铺|光谱|复检/.test(q)) {
    scores.quality_beam += 4;
  }
  if (/安全|隐患|风险|超期|降雨|暴雨|大风|天气|气象|雨量|积水|排水|环保|环境|黑土|遥感|应急预案/.test(q)) {
    scores.safety_env += 4;
  }
  if (/无人机|机巢|航线|情报板|vms|限速|提速|保通|导改|球机|摄像机|视频|抓拍|空地联动|机械|架桥机|养护|机电|运营预留|北龙/.test(q)) {
    scores.device_traffic += 4;
  }
  if (/展厅|讲解|导览|汇报|沙盘|三维|飞抵|飞到|定位|漫游|平安百年|品质工程/.test(q)) {
    scores.exhibition_3d += 4;
  }

  // Page context soft boost
  const mod = params.pageContext?.moduleId;
  if (mod) {
    for (const def of Object.values(SPECIALIST_REGISTRY)) {
      if (def.modules.includes(mod)) {
        scores[def.id] += 1;
      }
    }
  }

  // Scenario soft default when query is broad
  if (params.scenario === 'exhibition') scores.exhibition_3d += 1;
  if (params.scenario === 'field') scores.safety_env += 0.5;

  const ranked = (Object.entries(scores) as Array<[SpecialistId, number]>).sort((a, b) => b[1] - a[1]);
  const topScore = ranked[0][1];

  const primary: SpecialistId =
    topScore > 0
      ? ranked[0][0]
      : params.scenario === 'exhibition'
        ? 'exhibition_3d'
        : params.scenario === 'field'
          ? 'safety_env'
          : 'progress_material';

  const secondary = ranked
    .slice(1)
    .filter(([, s]) => s >= 4)
    .map(([id]) => id);

  const hasMultiActionSignal =
    secondary.length > 0 ||
    (/并|同时|顺便|以及|对照.*预案|对照.*规范|草拟|派发|新建隐患|发起.*单|一键闭环|应急联动/.test(q) &&
      q.length >= 14);

  return {
    primary,
    secondary,
    isCompound: hasMultiActionSignal,
  };
}
