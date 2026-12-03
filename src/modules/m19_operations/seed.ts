import { opsReservedContracts, type OpsModuleKey } from '@/db/schema/domains/m19';

type SeedDb = {
  insert: (table: never) => {
    values: (rows: never) => {
      onConflictDoUpdate: (cfg: never) => Promise<unknown>;
    };
  };
};

/**
 * 13 运营预留模块接口契约种子（仅写入预留模块槽位与北龙对接契约元数据，严禁虚构运营业务数据）
 */
export async function seedM19(rawDb: unknown) {
  const db = rawDb as SeedDb;

  const contracts: Array<{
    id: string;
    moduleKey: OpsModuleKey;
    slotTitle: string;
    slotDesc: string;
    inheritedSources: string[];
    endpointPath: string;
    partnerStatus: string;
    sortOrder: number;
  }> = [
    {
      id: 'OPS-MNT-01',
      moduleKey: 'maintenance',
      slotTitle: '养护巡查（预留位置）',
      slotDesc: '预留日常/定期/专项养护巡查台账与沿线桩号轨迹接入位置，承接建设期路线底图及无人机巡检航线基础。',
      inheritedSources: ['全线 146.8km 路线底图与桩号编码', '无人机巡检既有航线与机巢底座'],
      endpointPath: '/api/v1/ops-reserved/maintenance/patrols',
      partnerStatus: '框架预留 · 待与北龙对接运营需求',
      sortOrder: 1,
    },
    {
      id: 'OPS-MNT-02',
      moduleKey: 'maintenance',
      slotTitle: '病害记录（预留位置）',
      slotDesc: '预留路面、桥梁、涵洞及边坡病害建档、等级评定与影像闭环位置；现阶段不填充任何虚构病害数据。',
      inheritedSources: ['26 座主线桥及 4 处互通结构物编码', '建设期质量追溯与环境核查影像档案'],
      endpointPath: '/api/v1/ops-reserved/maintenance/defects',
      partnerStatus: '框架预留 · 待与北龙对接运营需求',
      sortOrder: 2,
    },
    {
      id: 'OPS-MNT-03',
      moduleKey: 'maintenance',
      slotTitle: '养护计划与作业（预留位置）',
      slotDesc: '预留年度/季度/应急养护计划编排、施工占道保通协同与作业验收位置，衔接施工保通管理既有流程。',
      inheritedSources: ['施工保通导改方案库与断面监测框架', '全线 6 工区养护责任区划基础'],
      endpointPath: '/api/v1/ops-reserved/maintenance/work-orders',
      partnerStatus: '框架预留 · 待与北龙对接运营需求',
      sortOrder: 3,
    },
    {
      id: 'OPS-MNT-04',
      moduleKey: 'maintenance',
      slotTitle: '养护档案（预留位置）',
      slotDesc: '预留一桥一档、一路一档电子移交与全周期运维评估档案位置，承接交工验收数字孪生模型与竣工资料。',
      inheritedSources: ['4D BIM 竣工结构物模型及基础资料目录', '平安百年品质工程验收与推广资料'],
      endpointPath: '/api/v1/ops-reserved/maintenance/archives',
      partnerStatus: '框架预留 · 待与北龙对接运营需求',
      sortOrder: 4,
    },
    {
      id: 'OPS-MECH-01',
      moduleKey: 'electromechanical',
      slotTitle: '机电设备台账（预留位置）',
      slotDesc: '预留监控、通信、照明、收费及沿线情报板等全线机电设施资产编码与点位台账位置。',
      inheritedSources: ['沿线视频监控设备目录 (47 路)', '沿线情报板 VMS 台账 (24 块)', '沿线气象与雨量监测站 (5 处)'],
      endpointPath: '/api/v1/ops-reserved/electromechanical/assets',
      partnerStatus: '框架预留 · 待与北龙对接运营需求',
      sortOrder: 5,
    },
    {
      id: 'OPS-MECH-02',
      moduleKey: 'electromechanical',
      slotTitle: '运行状态（预留位置）',
      slotDesc: '预留机电设备在线率、通信链路、供配电负荷与边缘节点健康状态实时接入位置；待运营期调研后确定指标口径。',
      inheritedSources: ['系统接入网关健康监控与状态映射底座', '信息发布回读及视频在线状态监测框架'],
      endpointPath: '/api/v1/ops-reserved/electromechanical/telemetry',
      partnerStatus: '框架预留 · 待与北龙对接运营需求',
      sortOrder: 6,
    },
    {
      id: 'OPS-MECH-03',
      moduleKey: 'electromechanical',
      slotTitle: '故障报修与维护（预留位置）',
      slotDesc: '预留设备故障告警、备品备件领用、维修派单与闭环复检档案位置；本版严格保持空白待接状态。',
      inheritedSources: ['建设期工单审核与闭环留痕引擎', '全周期重点设备档案管理模式'],
      endpointPath: '/api/v1/ops-reserved/electromechanical/repairs',
      partnerStatus: '框架预留 · 待与北龙对接运营需求',
      sortOrder: 7,
    },
  ];

  for (const row of contracts) {
    await db
      .insert(opsReservedContracts as never)
      .values(row as never)
      .onConflictDoUpdate({
        target: opsReservedContracts.id,
        set: { ...row, updatedAt: new Date() },
      } as never);
  }

  console.log('[seed-m19] 运营预留模块接口契约(7项占位，零虚构业务数据) 写入完成');
}
