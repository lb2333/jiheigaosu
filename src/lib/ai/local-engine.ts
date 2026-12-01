import { listWorkSectionsSummary, runQueryDomainData, runResolvePlatformRoute, type QueryDomainKey } from '@/lib/ai/tools/domain-query';
import { runComposeExhibitionTour, runFlyCesiumCamera } from '@/lib/ai/tools/exhibition';
import { getSectionLabel, makeEvidence, resolveSectionIdFromText } from '@/lib/ai/tools/helpers';
import { runQueryObjectPanorama } from '@/lib/ai/tools/panorama';
import { runAggregateSmartAlerts } from '@/lib/ai/tools/smart-alerts';
import { runAnalyzeSpecialTopic, type SpecialAnalysisTopic } from '@/lib/ai/tools/special-analysis';
import { runBuildWorkflowGuide } from '@/lib/ai/tools/workflow';
import type { DeviceControlPendingPayload } from '@/lib/ai/types';

export interface LocalEngineToolCall {
  toolName: string;
  input: Record<string, unknown>;
  output: unknown;
}

export interface LocalEngineResult {
  text: string;
  toolCalls: LocalEngineToolCall[];
}

function detectDomainFromQuery(q: string): QueryDomainKey | null {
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

export async function runLocalBusinessEngine(params: {
  query: string;
  scenario: string;
  activeSectionId?: string;
}): Promise<LocalEngineResult> {
  const q = params.query.trim();
  const secFromText = resolveSectionIdFromText(q);
  const secId = secFromText !== 'all' ? secFromText : params.activeSectionId || 'all';
  const secLabel = getSectionLabel(secId);

  // 1. High-risk Device Control Gate (Never execute directly without human confirmation!)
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
        sectionId: secId === 'all' ? 'sec2' : secId,
        sectionName: secId === 'all' ? '二工区' : secLabel,
        commandSummary: '向沿线情报板下发施工提示信息',
        parameters: {
          boardId: 'VMS-BT-A01',
          line1: '前方K34施工占道',
          line2: '请减速慢行 限速60',
          durationMin: 120,
        },
        impactNotice: '将实时刷新高速公路现场 LED 情报板显示内容，面向社会车辆发布交通诱导。',
        _evidence: makeEvidence({ sources: ['publish_boards'], recordCount: 1 }),
      };
    } else if (q.includes('限速') || q.includes('提速')) {
      pending = {
        cardType: 'device_control_pending',
        actionKind: 'device_control',
        deviceType: 'speed_limit',
        targetId: 'QD-01',
        targetName: '智慧提速试点区段 QD-01',
        sectionId: secId === 'all' ? 'sec2' : secId,
        sectionName: secId === 'all' ? '二工区' : secLabel,
        commandSummary: '调整试点区段分车道限速策略',
        parameters: {
          segId: 'QD-01',
          innerLimitKmh: 100,
          outerLimitKmh: 80,
          mode: '人工确认执行',
        },
        impactNotice: '将同步调整可变限速标志与路段交通诱导策略，影响行车速度管控。',
        _evidence: makeEvidence({ sources: ['speed_strategies'], recordCount: 1 }),
      };
    } else if (q.includes('抓拍') || q.includes('球机') || q.includes('摄像机')) {
      pending = {
        cardType: 'device_control_pending',
        actionKind: 'device_control',
        deviceType: 'camera_capture',
        targetId: 'CAM-YD-A01',
        targetName: '二工区关键作业面摄像机',
        sectionId: secId === 'all' ? 'sec2' : secId,
        sectionName: secId === 'all' ? '二工区' : secLabel,
        commandSummary: '联动高清球机转向指定工点并抓拍取证',
        parameters: {
          cameraId: 'CAM-YD-A01',
          preset: '主桥作业面预置位1',
          captureCount: 3,
        },
        impactNotice: '将调度现场监控云台转向并写入取证抓拍档案。',
        _evidence: makeEvidence({ sources: ['video_cameras'], recordCount: 1 }),
      };
    } else {
      pending = {
        cardType: 'device_control_pending',
        actionKind: 'device_control',
        deviceType: 'uav_patrol',
        targetId: 'UAV-A01',
        targetName: '二工区机场 01 号无人机（UAV-A01）',
        sectionId: secId === 'all' ? 'sec2' : secId,
        sectionName: secId === 'all' ? '二工区' : secLabel,
        commandSummary: `起飞执行 ${secId === 'all' ? '二工区' : secLabel} 重点桥梁/场站专项巡检`,
        parameters: {
          uavId: 'UAV-A01',
          routeCode: 'tpl-ql-a',
          altitudeM: 120,
          preflightCheck: '待人工核对',
        },
        impactNotice: '涉及现场无人机机巢开舱起飞与空域作业，必须经授权人员人工确认后方可执行。',
        _evidence: makeEvidence({ sources: ['uav_fleet', 'uav_routes'], recordCount: 1 }),
      };
    }

    return {
      text: `检测到设备控制指令「${pending.commandSummary}」。根据平台安全可控规范，设备控制动作**不会自动执行**，请您核对下方设备参数后点击「确认执行」或「拒绝取消」。`,
      toolCalls: [
        {
          toolName: 'requestDeviceControlPending',
          input: { targetId: pending.targetId, deviceType: pending.deviceType },
          output: pending,
        },
      ],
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
        sectionName: secId === 'all' ? '二工区' : secLabel,
        dueDate: '2026-12-05',
        category: 'issues',
      },
      impactNotice: '确认后将写入 PostgreSQL focus_items 表并在综合首页展示。',
      todoDraft: {
        title: q.replace(/推送待办|添加待办|推送到重点关注/g, '').trim() || `${secId === 'all' ? '二工区' : secLabel} 重点隐患与备料督办事项`,
        sectionName: secId === 'all' ? '二工区' : secLabel,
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
    };
  }

  // 3. Special Topic Analysis (Beam Yard / Quality / Progress / Material)
  const specialTopic = detectSpecialTopic(q);
  if (specialTopic) {
    const card = await runAnalyzeSpecialTopic({ topic: specialTopic, sectionId: secId });
    return {
      text: `已完成「${card.topicTitle}」（范围：${card.scopeLabel}）：\n\n• **优势亮点**：${card.highlights[0] ?? '运行受控'}\n• **薄弱环节**：${card.weaknesses[0] ?? '暂无突出短板'}\n• **核心原因**：${card.rootCauses[0] ?? '详见下方诊断卡片'}`,
      toolCalls: [
        {
          toolName: 'analyzeSpecialTopic',
          input: { topic: specialTopic, sectionId: secId },
          output: card,
        },
      ],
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
    text: `已为您实时检索 PostgreSQL 全线六工区台账（G1211吉黑高速明水至北安段，全长 146.8 km）：\n\n${lines.join('\n')}\n\n您可以继续提问：\n- **全景穿透**：如「穿透查询二工区与桥梁示例A全景」\n- **四大专项**：如「深入分析梁场/质量/进度/备料情况」\n- **智能预警**：如「汇总当前滞后、超期和异常预警」\n- **控制门禁**：如「起飞无人机巡检二工区桥梁」（需人工确认）`,
    toolCalls: [
      {
        toolName: 'queryDomainData',
        input: { domain: 'progress', sectionId: 'all' },
        output: domainOverview,
      },
    ],
  };
}
