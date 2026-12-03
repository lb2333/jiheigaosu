import type { StoredPageContext } from '@/db/schema';
import type { AuthSession } from '@/lib/api/auth-guard';
import { listWorkSectionsSummary, runQueryDomainData, runResolvePlatformRoute, type QueryDomainKey } from '@/lib/ai/tools/domain-query';
import { runComposeExhibitionTour, runFlyCesiumCamera } from '@/lib/ai/tools/exhibition';
import { getSectionLabel, makeEvidence, resolveSectionIdFromText } from '@/lib/ai/tools/helpers';
import { runSearchKnowledgeBase } from '@/lib/ai/tools/knowledge';
import { runSaveAgentMemory } from '@/lib/ai/tools/memory';
import { runQueryObjectPanorama } from '@/lib/ai/tools/panorama';
import { buildActionDraftCard } from '@/lib/ai/tools/real-actions';
import { runAggregateSmartAlerts } from '@/lib/ai/tools/smart-alerts';
import { runAnalyzeSpecialTopic, type SpecialAnalysisTopic } from '@/lib/ai/tools/special-analysis';
import { runBuildWorkflowGuide } from '@/lib/ai/tools/workflow';
import type { AgentPlanCard, AgentPlanStep, DeviceControlPendingPayload } from '@/lib/ai/types';

export interface LocalEngineToolCall {
  toolName: string;
  input: Record<string, unknown>;
  output: unknown;
}

export interface LocalEngineResult {
  text: string;
  toolCalls: LocalEngineToolCall[];
  awaitingApproval?: boolean;
  executedSteps?: AgentPlanStep[];
}

function detectDomainFromQuery(q: string): QueryDomainKey | null {
  if (q.includes('养护') || q.includes('病害') || q.includes('机电运维') || q.includes('运营预留') || q.includes('北龙') || q.includes('报修')) return 'operations';
  if (q.includes('黑土') || q.includes('遥感') || q.includes('表土')) return 'blacksoil';
  if (q.includes('无人机') || q.includes('航线') || q.includes('机巢')) return 'uav';
  if (q.includes('视频') || q.includes('摄像机') || q.includes('球机') || q.includes('空地联动')) return 'video';
  if (q.includes('环境') || q.includes('气象') || q.includes('雨量') || q.includes('天气')) return 'environment';
  if (q.includes('情报板') || q.includes('信息发布') || q.includes('vms')) return 'publish';
  if (q.includes('智慧提速') || q.includes('限速') || q.includes('速度策略')) return 'speed';
  if (q.includes('保通') || q.includes('导改') || q.includes('拥堵') || q.includes('服务水平')) return 'traffic';
  if (q.includes('计量') || q.includes('支付') || q.includes('合同段')) return 'measure';
  if (q.includes('机械') || q.includes('架桥机') || q.includes('设备档案')) return 'machine';
  if (q.includes('人员') || q.includes('考勤') || q.includes('参建') || q.includes('组织')) return 'staff';
  if (q.includes('备料') || q.includes('料场') || q.includes('水泥') || q.includes('碎石')) return 'material';
  if (q.includes('安全') || q.includes('隐患') || q.includes('风险')) return 'safety';
  if (q.includes('质量') || q.includes('试验') || q.includes('拌合') || q.includes('摊铺') || q.includes('光谱')) return 'quality';
  if (q.includes('进度') || q.includes('月报') || q.includes('bim') || q.includes('里程碑')) return 'progress';
  return null;
}

function detectSpecialTopic(q: string): SpecialAnalysisTopic | null {
  const isAnalysis =
    q.includes('专项') ||
    q.includes('分析') ||
    q.includes('诊断') ||
    q.includes('研判') ||
    q.includes('好在哪') ||
    q.includes('差在哪') ||
    q.includes('原因') ||
    q.includes('缺口') ||
    q.includes('波动') ||
    q.includes('产量');
  if (!isAnalysis) return null;
  if (q.includes('梁场') || q.includes('预制梁')) return 'beam_yard';
  if (q.includes('备料') || q.includes('料场') || q.includes('缺口')) return 'material';
  if (q.includes('质量') || q.includes('合格率') || q.includes('试验') || q.includes('拌合')) return 'quality';
  if (q.includes('进度') || q.includes('滞后')) return 'progress';
  return null;
}

const MODULE_TO_DOMAIN: Record<string, QueryDomainKey> = {
  progress: 'progress',
  quality: 'quality',
  safety: 'safety',
  environment: 'environment',
  lifecycle: 'material',
  operations: 'operations',
  staff: 'staff',
  machine: 'machine',
  material: 'material',
  measure: 'measure',
  uav: 'uav',
  video: 'video',
  speed: 'speed',
  publish: 'publish',
  traffic: 'traffic',
  blacksoil: 'blacksoil',
};

export async function runLocalBusinessEngine(params: {
  query: string;
  scenario: string;
  activeSectionId?: string;
  pageContext?: StoredPageContext | null;
  runId?: string;
  threadId?: string;
  session?: AuthSession;
  planCard?: AgentPlanCard;
}): Promise<LocalEngineResult> {
  const q = params.query.trim();
  const secFromText = resolveSectionIdFromText(q);
  const secId =
    secFromText !== 'all'
      ? secFromText
      : params.pageContext?.activeSectionId && params.pageContext.activeSectionId !== 'all'
        ? params.pageContext.activeSectionId
        : params.activeSectionId || 'all';
  const secLabel = getSectionLabel(secId);
  const effectiveSec = secId === 'all' ? 'sec2' : secId;
  const effectiveSecLabel = getSectionLabel(effectiveSec);

  // 00. 13 运营预留模块反幻觉硬拦截（绝不虚构任何养护病害或机电报修业务数据）
  if (/(养护管理|养护巡查|病害记录|机电运维|故障报修|运营预留|北龙)/.test(q)) {
    const opsCard = await runQueryDomainData({ domain: 'operations', sectionId: 'all' });
    return {
      text: `针对您询问的 **13 运营预留模块（养护管理 / 机电运维）**：\n\n- **真实口径说明**：当前平台处于建设期向运营期衔接阶段，养护管理与机电运维**仅预留模块位置、继承底座与北龙对接接口契约，不虚构任何运营病害、养护作业或机电报修业务数据**。\n- **建设期可继承资产底座**：已统计全线 146.8 km 路线底图、26 座主线桥/4 处互通结构物编码、巡检影像及沿线视频/情报板/气象监测设施台账，具体运营功能与指标口径待与北龙建养对接调研后直接填充接入。`,
      toolCalls: [
        {
          toolName: 'queryDomainData',
          input: { domain: 'operations', sectionId: 'all' },
          output: opsCard,
        },
      ],
    };
  }

  // 0A. Save Long-term Memory Intent
  if (/^(请)?(记住|帮我记住|记下|以后优先|设为常驻规则)/.test(q) || q.includes('加入长期记忆')) {
    const cleaned = q
      .replace(/^(请)?(帮我)?(记住|记下|加入长期记忆)[：:，,\s]*/g, '')
      .trim();
    const memCard = await runSaveAgentMemory({
      content: cleaned || q,
      category: q.includes('规则') ? 'standing_rule' : 'preference',
      scope: q.includes('项目记忆') || q.includes('全局') ? 'project' : 'user',
      threadId: params.threadId,
      session: params.session,
    });
    return {
      text: memCard.message,
      toolCalls: [
        {
          toolName: 'saveAgentMemory',
          input: { content: memCard.content, scope: memCard.scope },
          output: memCard,
        },
      ],
    };
  }

  // 0B. Compound Playbook 1: Rain / Extreme Weather Emergency Cross-Domain Closed Loop
  const isWeatherEmergencyCompound =
    /(降雨|暴雨|大风|恶劣天气)/.test(q) &&
    /(排查|影响|预案|应急|草拟|情报板|无人机|核查|联动|闭环|处置)/.test(q);
  if (isWeatherEmergencyCompound) {
    const [envCard, panoCard, kbCard] = await Promise.all([
      runQueryDomainData({ domain: 'environment', sectionId: effectiveSec }),
      runQueryObjectPanorama({ target: effectiveSecLabel }),
      runSearchKnowledgeBase({ query: `${q} 强降雨 情报板 无人机 应急预案`, limit: 3 }),
    ]);

    const vmsDraft = buildActionDraftCard({
      actionType: 'draft_vms_publish',
      runId: params.runId,
      summary: `依据《极端降雨与大风施工安全应急预案》第4.1条，为 ${effectiveSecLabel} 上游情报板草拟雨天施工诱导单`,
      defaultValues: {
        boardId: 'VMS-BT-A01',
        sectionId: effectiveSec,
        title: `${effectiveSecLabel}强降雨保通诱导提示（AI联动）`,
        line1: '雨天路滑 前方施工',
        line2: '请减速慢行 限速60',
        publishImmediately: false,
      },
    });

    const toolCalls: LocalEngineToolCall[] = [
      { toolName: 'queryDomainData', input: { domain: 'environment', sectionId: effectiveSec }, output: envCard },
      { toolName: 'queryObjectPanorama', input: { target: effectiveSecLabel }, output: panoCard },
      { toolName: 'searchKnowledgeBase', input: { query: q }, output: kbCard },
      { toolName: 'draftBusinessAction', input: { actionType: 'draft_vms_publish' }, output: vmsDraft },
    ];

    const executedSteps: AgentPlanStep[] = [
      {
        stepNo: 1,
        title: '联查气象监测站与工区 6 维全景受影响状态',
        specialist: 'safety_env',
        specialistLabel: '安全环保黑土专家',
        toolName: 'queryObjectPanorama',
        riskLevel: 'L0',
        status: 'done',
        summary: `已核查 ${effectiveSecLabel} 环境雨量站与桥梁/梁场状态`,
      },
      {
        stepNo: 2,
        title: '检索极端降雨应急预案条款（RAG）',
        specialist: 'safety_env',
        specialistLabel: '安全环保黑土专家',
        toolName: 'searchKnowledgeBase',
        riskLevel: 'L0',
        status: 'done',
        summary: `命中 ${kbCard.citations.length} 条预案规定`,
      },
      {
        stepNo: 3,
        title: '草拟情报板诱导发布单（L1 可编辑确认）',
        specialist: 'device_traffic',
        specialistLabel: '设备保通与空地专家',
        toolName: 'draftBusinessAction',
        riskLevel: 'L1',
        status: 'awaiting_approval',
        summary: '待操作员确认写入 publish_orders',
      },
    ];

    if (q.includes('无人机') || q.includes('复核') || q.includes('航线')) {
      const uavDraft = buildActionDraftCard({
        actionType: 'dispatch_uav_task',
        runId: params.runId,
        summary: `在雨歇窗口期派发 ${effectiveSecLabel} 无人机专项复核桥梁排水与边坡状态（L2 高危控制）`,
        defaultValues: {
          uavId: 'UAV-A01',
          sectionId: effectiveSec,
          taskName: `${effectiveSecLabel}强降雨后桥梁与边坡无人机应急复核`,
          target: '桥梁示例A（K34+280）',
          scene: '桥梁专项',
          routeCode: 'HX-QL-A01',
        },
      });
      toolCalls.push({
        toolName: 'draftBusinessAction',
        input: { actionType: 'dispatch_uav_task' },
        output: uavDraft,
      });
      executedSteps.push({
        stepNo: 4,
        title: '派发无人机应急复核任务（L2 RBAC 强确认）',
        specialist: 'device_traffic',
        specialistLabel: '设备保通与空地专家',
        toolName: 'draftBusinessAction',
        riskLevel: 'L2',
        status: 'awaiting_approval',
        summary: '待操作员二次确认写入 uav_tasks / uav_fleet',
      });
    } else {
      const envDraft = buildActionDraftCard({
        actionType: 'create_env_inspection',
        runId: params.runId,
        summary: `依据预案第3.2条，派发 ${effectiveSecLabel} 桥头排水与防尘网核查整改单（L1）`,
        defaultValues: {
          sectionId: effectiveSec,
          title: `${effectiveSecLabel}强降雨后桥头积水与排水口核查`,
          facilityName: '桥梁示例A',
          stake: 'K34+280',
          findingDesc: '近1小时降雨超限提醒生效，需核查桥头排水口、运梁便道翻浆与基坑抽排情况。',
          rectifyRequire: '30分钟内清理排水堵塞并上报现场前后对比照片',
          deadline: '12-03 18:00',
        },
      });
      toolCalls.push({
        toolName: 'draftBusinessAction',
        input: { actionType: 'create_env_inspection' },
        output: envDraft,
      });
      executedSteps.push({
        stepNo: 4,
        title: '派发环境气象核查整改单（L1 可编辑确认）',
        specialist: 'safety_env',
        specialistLabel: '安全环保黑土专家',
        toolName: 'draftBusinessAction',
        riskLevel: 'L1',
        status: 'awaiting_approval',
        summary: '待操作员确认写入 env_inspection_issues',
      });
    }

    return {
      text: `已完成 **${effectiveSecLabel} 降雨应急跨模块协同排查**：\n\n1. **实时态势**：已核查沿线气象雨量台账与 ${effectiveSecLabel} 六维全景，识别当前受影响关键点位与未闭环项。\n2. **预案依据**：命中 ${kbCard.citations.map((c) => `《${c.docTitle}》${c.sectionRef}`).join('、') || '应急预案条款'}。\n3. **闭环草稿就绪**：已在下方生成可编辑确认卡片，您可直接修改参数并点击「确认写入业务台账」完成真实闭环。`,
      toolCalls,
      awaitingApproval: true,
      executedSteps,
    };
  }

  // 0C. Compound Playbook 2: Direct Real Business Ticket Drafting (Safety / Quality / Env / VMS Draft)
  if (/(新建|创建|发起|派发|起草|草拟).*(安全隐患|隐患单)/.test(q)) {
    const [kbCard, alertCard] = await Promise.all([
      runSearchKnowledgeBase({ query: '安全隐患 整改 时限 销项', limit: 2 }),
      runAggregateSmartAlerts({ sectionId: effectiveSec, domain: '安全' }),
    ]);
    const draft = buildActionDraftCard({
      actionType: 'create_safety_hazard',
      runId: params.runId,
      summary: `为 ${effectiveSecLabel} 起草安全隐患整改单，确认后真实写入 safety_hazards 台账`,
      defaultValues: {
        sectionId: effectiveSec,
        location: `${effectiveSecLabel} K34+280 桥梁作业面`,
        category: q.includes('排水') || q.includes('积水') ? '防汛排水' : q.includes('高处') ? '高处作业' : '临边防护',
        level: q.includes('重大') ? '重大隐患' : '一般隐患',
        description: q.replace(/^(请|帮我)?(新建|创建|发起|派发|起草|草拟)(一条)?/g, '').trim() || `${effectiveSecLabel} 现场防护与排水安全隐患待整改`,
        req: '按《隐患闭环管理办法》第5.1.2条限时整改，上传前后对比照片由监理复查销项',
        owner: `${effectiveSecLabel}安全负责人`,
        dueDate: '2026-12-04',
      },
    });
    return {
      text: `已结合 ${effectiveSecLabel} 安全预警现状与制度条款为您生成**可编辑安全隐患整改单草稿**（L1 门禁）。请核对或微调下方表单字段后点击确认，系统将真实写入「安全管理 → 隐患台账」。`,
      toolCalls: [
        { toolName: 'aggregateSmartAlerts', input: { sectionId: effectiveSec, domain: '安全' }, output: alertCard },
        { toolName: 'searchKnowledgeBase', input: { query: '安全隐患 整改 时限' }, output: kbCard },
        { toolName: 'draftBusinessAction', input: { actionType: 'create_safety_hazard' }, output: draft },
      ],
      awaitingApproval: true,
    };
  }

  if (/(新建|创建|发起|派发|起草|草拟).*(质量预警|质量复检|复检单|质量问题)/.test(q)) {
    const [kbCard, specCard] = await Promise.all([
      runSearchKnowledgeBase({ query: `${q} 梁场 拌合站 混凝土 质量`, limit: 2 }),
      runAnalyzeSpecialTopic({ topic: q.includes('梁场') ? 'beam_yard' : 'quality', sectionId: effectiveSec }),
    ]);
    const draft = buildActionDraftCard({
      actionType: 'dispatch_quality_issue',
      runId: params.runId,
      summary: `为 ${effectiveSecLabel} 发起质量预警复检单，确认后真实写入 quality_issues 台账`,
      defaultValues: {
        sectionId: effectiveSec,
        issueType: q.includes('拌合') ? '拌合质量' : q.includes('试验') ? '试验检测' : '梁场质量',
        title: `${effectiveSecLabel} ${q.includes('拌合') ? 'C50混凝土配合比波动' : '箱梁养护与张拉参数'}复检预警`,
        description: `结合专项质量分析与规范要求，建议对 ${effectiveSecLabel} 异常批次开展现场复检并锁定留样。`,
        measure: '核查配合比称量/蒸汽养护曲线，补做试验室强度复检报告并归档质量追溯。',
        deadline: '2026-12-05',
      },
    });
    return {
      text: `已完成 ${effectiveSecLabel} 质量专项核查与规范对照，并生成**可编辑质量预警复检单草稿**（L1 门禁），确认后将真实写入「质量管理 → 质量预警」。`,
      toolCalls: [
        { toolName: 'analyzeSpecialTopic', input: { topic: 'quality', sectionId: effectiveSec }, output: specCard },
        { toolName: 'searchKnowledgeBase', input: { query: q }, output: kbCard },
        { toolName: 'draftBusinessAction', input: { actionType: 'dispatch_quality_issue' }, output: draft },
      ],
      awaitingApproval: true,
    };
  }

  if (/(新建|创建|发起|派发|起草|草拟).*(环境核查|环保核查|环保整改|排水核查)/.test(q)) {
    const envCard = await runQueryDomainData({ domain: 'environment', sectionId: effectiveSec });
    const draft = buildActionDraftCard({
      actionType: 'create_env_inspection',
      runId: params.runId,
      summary: `为 ${effectiveSecLabel} 派发环境气象核查整改单，确认后真实写入 env_inspection_issues`,
      defaultValues: {
        sectionId: effectiveSec,
        title: `${effectiveSecLabel} 环境与防汛排水现场核查整改`,
        facilityName: '桥梁示例A',
        stake: 'K34+280',
        findingDesc: '现场雨量/气象测点异常提醒，需排查排水沟渠、扬尘网覆盖与施工污水拦截。',
        rectifyRequire: '完成现场排查清理并上传整改前后对比实景照片',
        deadline: '12-04 18:00',
      },
    });
    return {
      text: `已查询 ${effectiveSecLabel} 环境监测实况并生成**环境核查整改单草稿**（L1 门禁），确认后真实写入「环境监测 → 核查整改」。`,
      toolCalls: [
        { toolName: 'queryDomainData', input: { domain: 'environment', sectionId: effectiveSec }, output: envCard },
        { toolName: 'draftBusinessAction', input: { actionType: 'create_env_inspection' }, output: draft },
      ],
      awaitingApproval: true,
    };
  }

  if (/(草拟|起草|新建).*(情报板|发布单|vms)/i.test(q)) {
    const kbCard = await runSearchKnowledgeBase({ query: '情报板 VMS 审核 发布', limit: 2 });
    const draft = buildActionDraftCard({
      actionType: 'draft_vms_publish',
      runId: params.runId,
      summary: `为 ${effectiveSecLabel} 情报板起草信息发布单（默认 L1 待审核；勾选立即下发升级 L2 刷新现场板面）`,
      defaultValues: {
        boardId: 'VMS-BT-A01',
        sectionId: effectiveSec,
        title: `${effectiveSecLabel} 施工保通提示发布单（AI起草）`,
        line1: '前方K34施工占道',
        line2: '请减速慢行 限速60',
        publishImmediately: false,
      },
    });
    return {
      text: `已参照《情报板发布管理细则》生成**可编辑情报板发布单草稿**。您可在下方直接编辑两行 LED 显示文案，并选择「仅提交待审核（L1）」或「授权立即下发（L2）」。`,
      toolCalls: [
        { toolName: 'searchKnowledgeBase', input: { query: '情报板 VMS 审核 发布' }, output: kbCard },
        { toolName: 'draftBusinessAction', input: { actionType: 'draft_vms_publish' }, output: draft },
      ],
      awaitingApproval: true,
    };
  }

  // 0D. Page Context Quick Assist (from Global Floating Drawer)
  if (/(当前页|本页|这个页面)/.test(q) && params.pageContext?.moduleId) {
    const ctxDomain = MODULE_TO_DOMAIN[params.pageContext.moduleId] ?? 'progress';
    const [domainCard, alertsCard] = await Promise.all([
      runQueryDomainData({ domain: ctxDomain, sectionId: secId, onlyAbnormal: q.includes('异常') }),
      runAggregateSmartAlerts({ sectionId: secId }),
    ]);
    const toolCalls: LocalEngineToolCall[] = [
      { toolName: 'queryDomainData', input: { domain: ctxDomain, sectionId: secId }, output: domainCard },
      { toolName: 'aggregateSmartAlerts', input: { sectionId: secId }, output: alertsCard },
    ];
    let awaitingApproval = false;
    if (ctxDomain === 'safety' || ctxDomain === 'quality' || ctxDomain === 'environment') {
      const actionType =
        ctxDomain === 'safety'
          ? 'create_safety_hazard'
          : ctxDomain === 'quality'
            ? 'dispatch_quality_issue'
            : 'create_env_inspection';
      const draft = buildActionDraftCard({
        actionType,
        runId: params.runId,
        summary: `基于当前页面「${params.pageContext.moduleName} · ${params.pageContext.subPageName}」识别的异常态势，预填闭环整改草稿`,
        defaultValues:
          actionType === 'create_safety_hazard'
            ? {
                sectionId: effectiveSec,
                location: `${effectiveSecLabel} 当前页盯控点位`,
                category: '临边防护',
                level: '一般隐患',
                description: `基于「${params.pageContext.subPageName}」巡查发现的未闭环风险，发起专项督办整改单`,
                req: '责任工区限时整改并上传对比照片',
                owner: `${effectiveSecLabel}安全负责人`,
                dueDate: '2026-12-05',
              }
            : actionType === 'dispatch_quality_issue'
              ? {
                  sectionId: effectiveSec,
                  issueType: '梁场质量',
                  title: `${effectiveSecLabel} 质量异常复检督办`,
                  description: `基于「${params.pageContext.subPageName}」数据研判发起复检预警`,
                  measure: '补充试验室复检并闭合质量追溯',
                  deadline: '2026-12-05',
                }
              : {
                  sectionId: effectiveSec,
                  title: `${effectiveSecLabel} 环境测点异常现场核查`,
                  facilityName: '桥梁示例A',
                  stake: 'K34+280',
                  findingDesc: `基于「${params.pageContext.subPageName}」实时监测发起现场核查`,
                  rectifyRequire: '核查排水与防尘设施并回传照片',
                  deadline: '12-04 18:00',
                },
      });
      toolCalls.push({ toolName: 'draftBusinessAction', input: { actionType }, output: draft });
      awaitingApproval = true;
    }

    return {
      text: `已自动感知您当前位于「**${params.pageContext.moduleName} · ${params.pageContext.subPageName}**」（聚焦：${secLabel}），完成本模块数据诊断与关联预警排查：\n\n• **本页态势**：${domainCard.summary}\n• **全线关联预警**：共 ${alertsCard.totalCount} 项（高风险 ${alertsCard.highCount} 项）。`,
      toolCalls,
      awaitingApproval,
    };
  }

  // 0E. Engineering Standard / Emergency Plan Knowledge Base Search (RAG)
  if (
    /(规范|规程|应急预案|预案|条文|管理办法|管理细则|技术要点|什么标准|怎么规定|标准要求)/.test(q) &&
    !q.includes('引导') &&
    !q.includes('讲解词')
  ) {
    const kbCard = await runSearchKnowledgeBase({ query: q, limit: 4 });
    const toolCalls: LocalEngineToolCall[] = [
      { toolName: 'searchKnowledgeBase', input: { query: q }, output: kbCard },
    ];
    const domain = detectDomainFromQuery(q);
    if (domain) {
      const domainCard = await runQueryDomainData({ domain, sectionId: secId });
      toolCalls.push({
        toolName: 'queryDomainData',
        input: { domain, sectionId: secId },
        output: domainCard,
      });
    }
    return {
      text: `${kbCard.summary}\n\n${kbCard.citations
        .slice(0, 3)
        .map((c) => `- **《${c.docTitle}》${c.sectionRef}（${c.heading}）**：${c.excerpt}`)
        .join('\n')}`,
      toolCalls,
    };
  }

  // 1. High-risk Device Control Gate (Backward-compatible with existing device-confirm & verify-ai-upgrade)
  if (
    q.includes('起飞') ||
    q.includes('下发') ||
    q.includes('抓拍') ||
    q.includes('发布情报板') ||
    q.includes('调整限速') ||
    (q.includes('调整') && q.includes('限速')) ||
    q.includes('设备控制') ||
    (q.includes('无人机') && (q.includes('巡检执行') || q.includes('派飞') || q.includes('启动')))
  ) {
    let pending: DeviceControlPendingPayload;
    if (q.includes('情报板') || q.includes('vms')) {
      pending = {
        cardType: 'device_control_pending',
        actionKind: 'device_control',
        deviceType: 'vms_publish',
        targetId: 'VMS-BT-A01',
        targetName: '二工区施工保通情报板 A01',
        sectionId: effectiveSec,
        sectionName: effectiveSecLabel,
        commandSummary: '向沿线情报板下发施工提示信息',
        parameters: {
          boardId: 'VMS-BT-A01',
          line1: '前方K34施工占道',
          line2: '请减速慢行 限速60',
          durationMin: 120,
        },
        impactNotice: '确认后将真实写入 publish_orders 并同步刷新高速公路现场 LED 情报板显示内容。',
        _evidence: makeEvidence({ sources: ['publish_boards', 'publish_orders'], recordCount: 1 }),
      };
    } else if (q.includes('限速') || q.includes('提速')) {
      pending = {
        cardType: 'device_control_pending',
        actionKind: 'device_control',
        deviceType: 'speed_limit',
        targetId: 'QD-01',
        targetName: '智慧提速试点区段 QD-01',
        sectionId: effectiveSec,
        sectionName: effectiveSecLabel,
        commandSummary: '调整试点区段分车道限速策略',
        parameters: {
          segId: 'QD-01',
          innerLimitKmh: 100,
          outerLimitKmh: 80,
          mode: '人工确认执行',
        },
        impactNotice: '确认后将真实更新 speed_strategies 台账并同步记录审核留痕，影响路段行车速度管控。',
        _evidence: makeEvidence({ sources: ['speed_strategies'], recordCount: 1 }),
      };
    } else if (q.includes('抓拍') || q.includes('球机') || q.includes('摄像机')) {
      pending = {
        cardType: 'device_control_pending',
        actionKind: 'device_control',
        deviceType: 'camera_capture',
        targetId: 'CAM-YD-A01',
        targetName: '二工区关键作业面摄像机',
        sectionId: effectiveSec,
        sectionName: effectiveSecLabel,
        commandSummary: '联动高清球机转向指定工点并抓拍取证',
        parameters: {
          cameraId: 'CAM-YD-A01',
          preset: '主桥作业面预置位1',
          captureCount: 3,
        },
        impactNotice: '确认后将真实向 video_evidence_captures 写入取证抓拍档案并记录审计日志。',
        _evidence: makeEvidence({ sources: ['video_cameras', 'video_evidence_captures'], recordCount: 1 }),
      };
    } else {
      pending = {
        cardType: 'device_control_pending',
        actionKind: 'device_control',
        deviceType: 'uav_patrol',
        targetId: 'UAV-A01',
        targetName: '二工区机场 01 号无人机（UAV-A01）',
        sectionId: effectiveSec,
        sectionName: effectiveSecLabel,
        commandSummary: `起飞执行 ${effectiveSecLabel} 重点桥梁/场站专项巡检`,
        parameters: {
          uavId: 'UAV-A01',
          routeCode: 'HX-QL-A01',
          altitudeM: 120,
          preflightCheck: '待人工核对',
        },
        impactNotice: '确认后将真实在 uav_tasks 创建执行中巡检任务、更新飞行器状态并写入实时事件流。',
        _evidence: makeEvidence({ sources: ['uav_fleet', 'uav_tasks'], recordCount: 1 }),
      };
    }

    return {
      text: `检测到高危设备控制指令「${pending.commandSummary}」（L2 门禁）。根据平台安全可控规范，设备控制动作**不会自动执行**，请您核对下方设备参数后点击「确认执行」或「拒绝取消」。`,
      toolCalls: [
        {
          toolName: 'requestDeviceControlPending',
          input: { targetId: pending.targetId, deviceType: pending.deviceType },
          output: pending,
        },
      ],
      awaitingApproval: true,
    };
  }

  // 2. Push Todo Gate
  if (q.includes('推送待办') || q.includes('添加待办') || q.includes('推送到重点关注')) {
    const todoPending: DeviceControlPendingPayload = {
      cardType: 'device_control_pending',
      actionKind: 'todo_push',
      targetId: 'focus_items',
      targetName: '首页「重点关注」待办台账',
      sectionId: secId,
      sectionName: secLabel,
      commandSummary: '向重点关注台账推送一条 AI 督办事项',
      parameters: {
        sectionName: effectiveSecLabel,
        dueDate: '2026-12-05',
        category: 'issues',
      },
      impactNotice: '确认后将写入 PostgreSQL focus_items 表并在综合首页展示。',
      todoDraft: {
        title:
          q.replace(/推送待办|添加待办|推送到重点关注/g, '').trim() ||
          `${effectiveSecLabel} 重点隐患与备料督办事项`,
        sectionName: effectiveSecLabel,
        dueDate: '2026-12-05',
        category: 'issues',
        statusTone: 'warn',
      },
      _evidence: makeEvidence({ sources: ['focus_items'], recordCount: 1 }),
    };

    return {
      text: '已生成「重点关注」待办推送草稿，请您确认工区与内容后点击「确认推送」。',
      toolCalls: [
        {
          toolName: 'requestDeviceControlPending',
          input: { actionKind: 'todo_push' },
          output: todoPending,
        },
      ],
      awaitingApproval: true,
    };
  }

  // 3. Special Topic Analysis (Beam Yard / Quality / Progress / Material)
  const specialTopic = detectSpecialTopic(q);
  if (specialTopic) {
    const card = await runAnalyzeSpecialTopic({ topic: specialTopic, sectionId: secId });
    const toolCalls: LocalEngineToolCall[] = [
      {
        toolName: 'analyzeSpecialTopic',
        input: { topic: specialTopic, sectionId: secId },
        output: card,
      },
    ];
    // Attach relevant standard citations for deeper engineering authority
    if (specialTopic === 'beam_yard' || specialTopic === 'quality' || specialTopic === 'material') {
      const kbQuery =
        specialTopic === 'beam_yard'
          ? '梁场 张拉 压浆 蒸汽养生'
          : specialTopic === 'material'
            ? '备料 安全库存 隔离 复检'
            : '拌合站 混凝土 温度 质量';
      const kbCard = await runSearchKnowledgeBase({ query: kbQuery, limit: 2 });
      if (kbCard.citations.length > 0) {
        toolCalls.push({ toolName: 'searchKnowledgeBase', input: { query: kbQuery }, output: kbCard });
      }
    }
    return {
      text: `已完成「${card.topicTitle}」（范围：${card.scopeLabel}）：\n\n• **优势亮点**：${card.highlights[0] ?? '运行受控'}\n• **薄弱环节**：${card.weaknesses[0] ?? '暂无突出短板'}\n• **核心原因**：${card.rootCauses[0] ?? '详见下方诊断卡片'}`,
      toolCalls,
    };
  }

  // 4. Exhibition Tour / Speech Composition
  if (
    q.includes('讲解词') ||
    q.includes('导览') ||
    q.includes('汇报') ||
    q.includes('展厅') ||
    (params.scenario === 'exhibition' && q.includes('介绍') && !q.includes('飞抵'))
  ) {
    const theme =
      q.includes('平安') || q.includes('品质') || q.includes('安全闭环')
        ? 'quality_safety'
        : q.includes('智慧建造') || q.includes('孪生') || q.includes('数字化')
          ? 'smart_highway'
          : q.includes('二工区')
            ? 'sec2_highlights'
            : 'overview';
    const card = await runComposeExhibitionTour({ theme, sectionId: secId });
    return {
      text: `已为您编排「${card.themeTitle}」（共 ${card.totalScenes} 幕），均基于 PostgreSQL 最新真实工程数据生成，您可逐幕点击「切换三维视角」或「语音播报」。`,
      toolCalls: [
        {
          toolName: 'composeExhibitionTour',
          input: { theme, sectionId: secId },
          output: card,
        },
      ],
    };
  }

  // 5. Workflow Guide
  if (
    q.includes('引导') ||
    q.includes('怎么办理') ||
    q.includes('如何办理') ||
    q.includes('整改闭环') ||
    q.includes('报表上传') ||
    q.includes('上传报表') ||
    q.includes('复查流程')
  ) {
    const wfType =
      q.includes('进度') && (q.includes('报表') || q.includes('月报'))
        ? 'progress_report'
        : q.includes('备料') && (q.includes('报表') || q.includes('日报'))
          ? 'material_report'
          : q.includes('质量')
            ? 'quality_review'
            : 'hazard_rectify';
    const card = await runBuildWorkflowGuide({ workflowType: wfType, sectionId: secId });
    return {
      text: `已为您生成「${card.workflowTitle}」，并同步拉取了当前 ${card.pendingItems.length} 条真实待办单据供直接办理。`,
      toolCalls: [
        {
          toolName: 'buildWorkflowGuide',
          input: { workflowType: wfType, sectionId: secId },
          output: card,
        },
      ],
    };
  }

  // 6. Smart Alerts Aggregation
  if (
    q.includes('预警') ||
    q.includes('告警') ||
    q.includes('滞后') ||
    q.includes('超期') ||
    q.includes('异常') ||
    q.includes('重点问题') ||
    q.includes('待协同') ||
    q.includes('关键节点')
  ) {
    const card = await runAggregateSmartAlerts({ sectionId: secId });
    return {
      text: `${card.summary}\n已按严重程度排序并定位责任主体与原因，点击卡片右侧入口即可直达对应处置页面。`,
      toolCalls: [
        {
          toolName: 'aggregateSmartAlerts',
          input: { sectionId: secId },
          output: card,
        },
      ],
    };
  }

  // 7. Cross-module Object Panorama
  if (
    q.includes('全景') ||
    q.includes('穿透') ||
    q.includes('串联') ||
    /k\d+\+?\d*/i.test(q) ||
    q.includes('桥梁示例a') ||
    q.includes('桥梁示例A') ||
    q.includes('梁场示例a') ||
    q.includes('梁场示例A') ||
    q.includes('拌合站示例a') ||
    q.includes('拌合站示例A')
  ) {
    const card = await runQueryObjectPanorama({ target: q });
    const toolCalls: LocalEngineToolCall[] = [
      {
        toolName: 'queryObjectPanorama',
        input: { target: q },
        output: card,
      },
    ];
    if ((q.includes('飞抵') || q.includes('定位') || q.includes('查看')) && card.cesiumTarget) {
      toolCalls.push({
        toolName: 'flyCesiumCamera',
        input: card.cesiumTarget,
        output: runFlyCesiumCamera(card.cesiumTarget),
      });
    }
    return {
      text: `${card.summary}\n所有指标均来自各业务子系统最新台账；若存在未回传项已同步标注。`,
      toolCalls,
    };
  }

  // 8. Route Jump / Domain Natural-language Retrieval
  const isNavIntent =
    q.includes('打开') ||
    q.includes('切换') ||
    q.includes('跳转') ||
    q.includes('进入') ||
    q.includes('查看');
  const domain = detectDomainFromQuery(q);

  if (domain) {
    const domainCard = await runQueryDomainData({
      domain,
      sectionId: secId,
      onlyAbnormal: q.includes('异常') || q.includes('未闭环'),
    });
    const navCard = runResolvePlatformRoute({
      moduleOrQuery: q,
      reason: '根据您的提问匹配平台校验通过的业务页面',
    });

    const toolCalls: LocalEngineToolCall[] = [
      {
        toolName: 'queryDomainData',
        input: { domain, sectionId: secId },
        output: domainCard,
      },
    ];
    if (isNavIntent) {
      toolCalls.push({
        toolName: 'resolvePlatformRoute',
        input: { moduleOrQuery: q },
        output: navCard,
      });
    }

    return {
      text: `${domainCard.summary}${isNavIntent ? `\n已为您匹配合法页面「${navCard.label}」（\`${navCard.href}\`），点击下方跳转卡片即可进入，避免无效路径。` : ''}`,
      toolCalls,
    };
  }

  if (isNavIntent) {
    const navCard = runResolvePlatformRoute({
      moduleOrQuery: q,
      reason: '经平台路由白名单校验的目标模块页面',
    });
    return {
      text: `已为您定位平台页面「${navCard.label}」（\`${navCard.href}\`），请点击下方卡片直达。`,
      toolCalls: [
        {
          toolName: 'resolvePlatformRoute',
          input: { moduleOrQuery: q },
          output: navCard,
        },
      ],
    };
  }

  // 9. Section-specific or Full-corridor Summary Fallback
  if (secFromText !== 'all') {
    const card = await runQueryObjectPanorama({ target: secFromText });
    return {
      text: card.summary,
      toolCalls: [
        {
          toolName: 'queryObjectPanorama',
          input: { target: secFromText },
          output: card,
        },
      ],
    };
  }

  const sections = await listWorkSectionsSummary();
  const domainOverview = await runQueryDomainData({ domain: 'progress', sectionId: 'all' });
  const lines = sections.map(
    (s) =>
      `- **${s.name}**（${s.stakeRange}）：路基 ${s.progressMetrics[0]}% · 桥梁 ${s.progressMetrics[1]}% · 路面 ${s.progressMetrics[2]}% · 场站 ${s.progressMetrics[3]}%`
  );
  return {
    text: `已为您实时检索 PostgreSQL 全线六工区台账（G1211吉黑高速明水至北安段，全长 146.8 km）：\n\n${lines.join('\n')}\n\n您可以尝试工程智能体进阶指令：\n- **复合应急闭环**：如「排查二工区降雨对桥梁和梁场的影响，对照应急预案草拟情报板提示并安排无人机复核」\n- **真实单据派发**：如「新建二工区防汛排水安全隐患整改单」或「发起拌合站质量复检预警单」\n- **规范知识检索**：如「查询箱梁张拉压浆与冬施蒸汽养生规范要求」\n- **长期记忆设置**：如「记住：以后每次分析优先关注二工区桥梁示例A」`,
    toolCalls: [
      {
        toolName: 'queryDomainData',
        input: { domain: 'progress', sectionId: 'all' },
        output: domainOverview,
      },
    ],
  };
}
