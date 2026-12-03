export type QuickPromptTone = 'cyan' | 'emerald' | 'amber' | 'sky';

export interface QuickPromptItem {
  id: string;
  tag: string;
  tone: QuickPromptTone;
  label: string;
  prompt: string;
}

export const SCENARIO_QUICK_PROMPTS: Record<'exhibition' | 'analysis' | 'field', QuickPromptItem[]> = {
  exhibition: [
    {
      id: 'ex-tour-overview',
      tag: '导览',
      tone: 'cyan',
      label: '全线建设成果 4 幕汇报讲解词',
      prompt: '请编排一套全线建设成果展厅汇报讲解词与导览视角',
    },
    {
      id: 'ex-tour-sec2',
      tag: '导览',
      tone: 'cyan',
      label: '二工区智慧场站专题讲解',
      prompt: '请编排二工区重点工程与智慧场站展厅讲解词',
    },
    {
      id: 'ex-tour-pingan',
      tag: '导览',
      tone: 'emerald',
      label: '平安百年品质工程专题导览',
      prompt: '请编排平安百年品质工程与安全闭环展厅汇报讲解词',
    },
    {
      id: 'ex-pano-bridge',
      tag: '穿透',
      tone: 'sky',
      label: '桥梁示例A 全景并飞抵查看',
      prompt: '穿透查询桥梁示例A和二工区全景数据并飞抵查看',
    },
    {
      id: 'ex-env-live',
      tag: '检索',
      tone: 'sky',
      label: '沿线环境监测与气象站实况',
      prompt: '查询沿线环境监测站点和当前降雨气象实况',
    },
    {
      id: 'ex-alerts-focus',
      tag: '预警',
      tone: 'amber',
      label: '本月重点节点与待协同事项',
      prompt: '汇总全线所有滞后节点、超期隐患和重点关注问题',
    },
    {
      id: 'ex-ops-reserve',
      tag: '建管运',
      tone: 'emerald',
      label: '建管运一体与运营预留口径',
      prompt: '查询养护管理与机电运维运营预留模块当前接入与继承资产情况',
    },
  ],
  analysis: [
    {
      id: 'an-beam-yard',
      tag: '专项',
      tone: 'cyan',
      label: '智慧梁场产量与异常归因',
      prompt: '请对智慧梁场开展专项智能分析，讲清产量与异常原因',
    },
    {
      id: 'an-quality',
      tag: '专项',
      tone: 'cyan',
      label: '工程质量波动与失分项诊断',
      prompt: '请对工程质量开展专项智能分析，讲清好在哪差在哪及原因',
    },
    {
      id: 'an-progress',
      tag: '专项',
      tone: 'cyan',
      label: '全线进度对比与滞后卡点',
      prompt: '请对工程进度开展专项智能分析，讲清各工区滞后原因',
    },
    {
      id: 'an-material',
      tag: '专项',
      tone: 'cyan',
      label: '备料缺口与隔离批次拆解',
      prompt: '请对全周期备料开展专项智能分析，讲清备料缺口原因',
    },
    {
      id: 'an-pano-k34',
      tag: '穿透',
      tone: 'sky',
      label: '二工区 K34+280 六维全景',
      prompt: '穿透查询二工区 K34+280 与桥梁示例A跨模块全景数据',
    },
    {
      id: 'an-alerts',
      tag: '预警',
      tone: 'amber',
      label: '全线滞后/超期/异常智能归因',
      prompt: '汇总全线滞后、超期与异常预警并定位责任人',
    },
    {
      id: 'an-measure',
      tag: '检索',
      tone: 'emerald',
      label: '计量支付进度与未回传核查',
      prompt: '查询全线计量管理合同段累计金额与支付回传情况',
    },
    {
      id: 'an-traffic',
      tag: '检索',
      tone: 'sky',
      label: '施工保通瓶颈与服务水平',
      prompt: '查询施工保通导改方案与瓶颈断面服务水平',
    },
    {
      id: 'an-compound-rain',
      tag: '闭环',
      tone: 'amber',
      label: '二工区降雨应急联查+预案+草拟单',
      prompt: '排查二工区降雨对桥梁和梁场的影响，对照应急预案草拟情报板提示并安排无人机复核',
    },
    {
      id: 'an-kb-winter',
      tag: '规范',
      tone: 'emerald',
      label: '箱梁张拉压浆与冬施养生规范',
      prompt: '查询箱梁张拉压浆与冬季混凝土蒸汽养生施工规范要求',
    },
  ],
  field: [
    {
      id: 'fd-compound-rain',
      tag: '闭环',
      tone: 'amber',
      label: '降雨应急闭环（情报板+无人机）',
      prompt: '排查二工区降雨对桥梁和梁场的影响，对照应急预案草拟情报板提示并安排无人机复核',
    },
    {
      id: 'fd-create-hazard',
      tag: '派单',
      tone: 'emerald',
      label: '新建二工区安全隐患整改单',
      prompt: '新建二工区防汛排水与临边防护安全隐患整改单',
    },
    {
      id: 'fd-hazard',
      tag: '办理',
      tone: 'emerald',
      label: '安全隐患整改闭环引导',
      prompt: '引导我办理安全隐患整改闭环',
    },
    {
      id: 'fd-progress-report',
      tag: '办理',
      tone: 'emerald',
      label: '工程进度月报上传引导',
      prompt: '引导我上传二工区工程进度报表',
    },
    {
      id: 'fd-material-report',
      tag: '办理',
      tone: 'emerald',
      label: '备料日报核对与确认引导',
      prompt: '引导我核对确认备料日报',
    },
    {
      id: 'fd-quality-review',
      tag: '办理',
      tone: 'emerald',
      label: '质量预警复检闭环引导',
      prompt: '引导我办理质量预警复检闭环',
    },
    {
      id: 'fd-blacksoil-nav',
      tag: '直达',
      tone: 'sky',
      label: '黑土地保护遥感影像对比',
      prompt: '切换至黑土地保护遥感影像对比',
    },
    {
      id: 'fd-uav-gate',
      tag: '门禁',
      tone: 'amber',
      label: '申请无人机起飞巡检',
      prompt: '起飞无人机巡检二工区桥梁',
    },
    {
      id: 'fd-vms-gate',
      tag: '门禁',
      tone: 'amber',
      label: '申请下发情报板提示',
      prompt: '下发二工区情报板施工提示信息',
    },
    {
      id: 'fd-speed-gate',
      tag: '门禁',
      tone: 'amber',
      label: '申请调整智慧提速限速',
      prompt: '调整智慧提速试点区段限速策略',
    },
  ],
};

export const DRAWER_QUICK_PROMPTS: QuickPromptItem[] = [
  {
    id: 'dw-pano',
    tag: '穿透',
    tone: 'sky',
    label: '桥梁A全景',
    prompt: '穿透查询桥梁示例A和二工区全景数据',
  },
  {
    id: 'dw-alerts',
    tag: '预警',
    tone: 'amber',
    label: '智能预警',
    prompt: '汇总当前所有滞后、超期和异常预警',
  },
  {
    id: 'dw-beam',
    tag: '专项',
    tone: 'cyan',
    label: '梁场专项',
    prompt: '请对智慧梁场开展专项智能分析',
  },
  {
    id: 'dw-material',
    tag: '专项',
    tone: 'cyan',
    label: '备料缺口',
    prompt: '请对全周期备料开展专项智能分析，讲清备料缺口原因',
  },
  {
    id: 'dw-tour',
    tag: '导览',
    tone: 'cyan',
    label: '展厅导览',
    prompt: '请编排一套全线建设成果展厅汇报讲解词与导览视角',
  },
  {
    id: 'dw-hazard',
    tag: '办理',
    tone: 'emerald',
    label: '隐患办理',
    prompt: '引导我办理安全隐患整改闭环',
  },
  {
    id: 'dw-env',
    tag: '检索',
    tone: 'sky',
    label: '环境实况',
    prompt: '查询沿线环境监测站点和当前降雨气象实况',
  },
  {
    id: 'dw-uav',
    tag: '门禁',
    tone: 'amber',
    label: '无人机(确认)',
    prompt: '起飞无人机巡检二工区桥梁',
  },
];
