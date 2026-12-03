import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';
import {
  aiKnowledgeChunks,
  aiKnowledgeDocs,
  aiMemories,
  aiPatrolReports,
} from './schema';

interface SeedDocDef {
  id: string;
  title: string;
  category: '施工规范' | '应急预案' | '质量标准' | '安全制度' | '黑土环保';
  docCode: string;
  version: string;
  summary: string;
  chunks: Array<{
    sectionRef: string;
    heading: string;
    content: string;
    keywords: string[];
  }>;
}

const BUILTIN_KNOWLEDGE_DOCS: SeedDocDef[] = [
  {
    id: 'kb-jtg-3650',
    title: '公路桥涵施工技术规范（桥梁预制与架设节选）',
    category: '施工规范',
    docCode: 'JTG/T 3650-2020',
    version: '2020版',
    summary: '涵盖预制箱梁智能张拉、真空压浆、蒸汽养护及架桥机架梁作业关键质量与安全强制条款。',
    chunks: [
      {
        sectionRef: '第7.6.3条',
        heading: '预应力筋张拉双控标准',
        content:
          '预制箱梁预应力筋张拉应采用应力控制与伸长值校核双控法，实际伸长值与理论伸长值偏差应控制在 ±6% 以内；张拉时混凝土抗压强度及弹性模量须达到设计值的 90% 及以上，龄期不少于 7 天。',
        keywords: ['梁场', '预制梁', '箱梁', '张拉', '伸长值', '预应力', '质量'],
      },
      {
        sectionRef: '第7.9.5条',
        heading: '孔道压浆压力与密实度要求',
        content:
          '预应力张拉完成后应在 48 小时内实施真空辅助压浆。压浆压力宜控制在 0.5~0.7 MPa，持压稳压时间不少于 3 分钟，浆体水胶比不应大于 0.28，严禁出现漏浆、串孔与空洞。',
        keywords: ['梁场', '压浆', '孔道', '压力', '水胶比', '箱梁', '质量'],
      },
      {
        sectionRef: '第17.3.2条',
        heading: '架桥机过孔与主跨架梁安全控制',
        content:
          '架桥机纵移过孔与预制梁吊装前，必须核查支腿受力、防风锚固及限位开关状态；遇到 6 级及以上大风、暴雨或能见度低于 100 米的恶劣天气时，必须立即停止高空架梁与龙门吊吊装作业。',
        keywords: ['桥梁', '架梁', '架桥机', '大风', '暴雨', '龙门吊', '安全', '吊装'],
      },
    ],
  },
  {
    id: 'kb-winter-concrete',
    title: '寒区高速公路冬季混凝土施工与梁场养护规程',
    category: '质量标准',
    docCode: 'Q/JHGS-ZL-2026-02',
    version: 'V2.1',
    summary: '针对黑龙江高寒地区低温昼夜温差特征，明确拌合站骨料预热、出机温度及箱梁蒸汽养生温湿度控制指标。',
    chunks: [
      {
        sectionRef: '第3.2.1条',
        heading: '拌合站骨料加热与入模温度控制',
        content:
          '当室外日平均气温连续 5 天低于 5℃ 时进入冬期施工。C50 及以上高标号混凝土拌合水加热温度不得超过 60℃，骨料加热不得超过 40℃，混凝土出机温度不应低于 15℃，入模温度不应低于 10℃；称量偏差超过 ±1%（水泥/外加剂）或 ±2%（骨料）时须自动锁定复核。',
        keywords: ['拌合站', '混凝土', 'C50', '冬施', '冬季', '温度', '配合比', '超标', '质量'],
      },
      {
        sectionRef: '第4.1.4条',
        heading: '智慧梁场蒸汽养生四阶段温控曲线',
        content:
          '箱梁蒸汽养生分静停、升温、恒温、降温四阶段：静停不少于 4 小时（棚温 10~15℃）；升温速率不大于 10℃/h；恒温阶段棚内温度控制在 45~55℃、相对湿度 ≥90%；降温速率不大于 10℃/h，撤棚时梁体芯部与表层、表层与环境温差均不得超过 15℃。',
        keywords: ['梁场', '蒸汽养生', '养护', '温湿度', '温差', '箱梁', '冬施', '质量'],
      },
    ],
  },
  {
    id: 'kb-rain-wind-emergency',
    title: 'G1211吉黑高速极端降雨与大风施工安全应急预案',
    category: '应急预案',
    docCode: 'JHGS-YJ-2026-01',
    version: 'V3.0',
    summary: '规范小时降雨量超限、大风蓝色/黄色预警触发后的停工撤离、情报板诱导发布、无人机复核及积水排查闭环动作。',
    chunks: [
      {
        sectionRef: '第3.2条',
        heading: '强降雨阈值触发响应（≥25mm/h 或日累计≥40mm）',
        content:
          '沿线雨量站监测到近 1 小时降雨量达到 25mm 及以上或日累计降雨达 40mm 以上时，启动强降雨应急响应：1）立即暂停深基坑、高边坡、跨河桥梁墩台及临水作业；2）核查桥头、涵洞及低洼便道积水与排水口堵塞情况，30 分钟内派发环保/安全核查单；3）检查梁场运梁便道翻浆与软基沉降风险。',
        keywords: ['降雨', '暴雨', '雨量', '阈值', '积水', '排水', '停工', '桥梁', '边坡', '应急预案', '天气'],
      },
      {
        sectionRef: '第4.1条',
        heading: '情报板交通诱导与无人机空地复核联动',
        content:
          '极端天气或保通占道叠加期间，应在影响工区上游 2~5 km 情报板（VMS）优先发布“雨天路滑 施工慢行 / 限速60”诱导信息，并视风速条件（风速＜10.8m/s）在雨歇窗口期起飞无人机对重点桥梁、高边坡和积水点开展航线复核，形成空地联动证据链。',
        keywords: ['情报板', 'VMS', '无人机', '降雨', '天气', '限速', '保通', '空地联动', '应急预案'],
      },
      {
        sectionRef: '第4.4条',
        heading: '大风及低温寒潮专项防护',
        content:
          '当气象站瞬时风速超过 10.8 m/s（6 级风）时，龙门吊、塔吊、架桥机停止吊装并落钩锁轨，无人机严禁起飞；临时围挡、防尘网及拌合站保温棚须进行抗风加固复查。',
        keywords: ['大风', '风速', '天气', '无人机', '龙门吊', '防尘网', '加固', '应急预案'],
      },
    ],
  },
  {
    id: 'kb-safety-risk-control',
    title: '公路工程施工安全风险分级管控与隐患闭环管理办法',
    category: '安全制度',
    docCode: 'JHGS-AQ-2026-04',
    version: 'V1.5',
    summary: '明确隐患分级整改时限、超期督办升级机制及视频AI/无人机线索核查转隐患台账标准流程。',
    chunks: [
      {
        sectionRef: '第5.1.2条',
        heading: '一般隐患与重大隐患限时销项要求',
        content:
          '一般安全隐患整改时限原则上不超过 48 小时；涉及高处临边防护缺失、未佩戴安全带、大型起重吊装违章、基坑边坡失稳等重大隐患须立即停工整改并在 24 小时内由监理工程师复查销项。超期未闭环隐患须自动升级至指挥部重点督办台账。',
        keywords: ['安全', '隐患', '超期', '整改', '销项', '监理', '复查', '督办', '高处作业'],
      },
      {
        sectionRef: '第5.3.1条',
        heading: '视频AI预警与无人机线索核查规范',
        content:
          '视频 AI 识别出的未戴安全帽、反光衣缺失、禁区闯入或无人机识别出的边坡围挡破损线索，值班员应在 2 小时内完成人工核实；确认属实的须一键转派至安全隐患台账并绑定整改责任人，禁止无故搁置。',
        keywords: ['视频AI', '无人机', '告警', '线索', '安全帽', '隐患', '核实', '安全'],
      },
    ],
  },
  {
    id: 'kb-material-reserve',
    title: '全周期备料管理与原材料批次检验隔离规程',
    category: '质量标准',
    docCode: 'JHGS-BL-2026-03',
    version: 'V1.2',
    summary: '规范碎石、机制砂、水泥、沥青等主材冬储安全库存红线、复检隔离批次扣除规则及备料日报确认机制。',
    chunks: [
      {
        sectionRef: '第2.3.1条',
        heading: '关键主材安全库存红线与补料触发',
        content:
          '施工高峰期及冬储备料阶段，工区主要碎石、机制砂、水泥及沥青储备量低于计划总量 75% 或可供施工天数不足 10 天时，触发备料缺口预警，物资部应在 3 日内制定调拨或增补进场计划。',
        keywords: ['备料', '料场', '碎石', '水泥', '沥青', '缺口', '库存', '预警', '补料'],
      },
      {
        sectionRef: '第3.4.2条',
        heading: '复检中与不合格批次严禁混用规则',
        content:
          '进场原材料经抽检处于“复检中”或“不合格隔离”状态时，必须在料场挂红牌物理隔离，系统台账自动从可用库存中全额扣除，严禁未经复检合格流入拌合站生产或计入有效备料日报。',
        keywords: ['备料', '批次', '复检', '隔离', '不合格', '料场', '日报', '质量'],
      },
    ],
  },
  {
    id: 'kb-blacksoil-protection',
    title: '黑龙江省高速公路建设黑土地表土剥离与保护技术要点',
    category: '黑土环保',
    docCode: 'DB23/T-HT-2025',
    version: 'V1.0',
    summary: '规定耕地红线内表土剥离厚度、集中堆存防尘覆网、排水拦挡及卫星遥感影像定期比对核查要求。',
    chunks: [
      {
        sectionRef: '第3.1条',
        heading: '表土应剥尽剥与堆存防护红线',
        content:
          '占用永久基本农田及一般耕地施工前，须严格实施 30~50cm 耕作层表土剥离；堆土场堆高不得超过 4 米，坡面须全覆盖防尘防风网并设置周边截排水沟与警示标识牌，严禁混入建筑垃圾或越界碾压。',
        keywords: ['黑土地', '黑土', '表土剥离', '防尘网', '堆存', '红线', '环保', '耕地'],
      },
      {
        sectionRef: '第4.2条',
        heading: '遥感卷帘对比与越界图斑整改闭环',
        content:
          '每月结合高分卫星遥感影像与无人机正射影像开展地块卷帘对比，对疑似越界扰动或防尘网破损图斑在 24 小时内下发黑土地核查整改单，整改后须上传前后对比影像归档。',
        keywords: ['黑土地', '遥感', '影像', '图斑', '越界', '核查', '整改', '无人机'],
      },
    ],
  },
  {
    id: 'kb-traffic-speed-vms',
    title: '高速公路改扩建/施工保通分段调速与情报板发布管理细则',
    category: '安全制度',
    docCode: 'JHGS-BT-2026-05',
    version: 'V2.0',
    summary: '明确施工保通导改区段限速衔接、智慧提速动态调速审核及沿线 LED 情报板“编审授发”四步闭环规范。',
    chunks: [
      {
        sectionRef: '第3.1.3条',
        heading: '施工占道与受限区段分级限速规则',
        content:
          '主线半幅占道或导改瓶颈区段须采用逐级递减限速（100 → 80 → 60 km/h），单级降速幅度不得超过 20 km/h；智慧提速试点区段内侧小客车与外侧货车分车道限速调整须经算法研判与人工审核双确认后方可下发。',
        keywords: ['限速', '智慧提速', '施工保通', '导改', '速度策略', '瓶颈', '保通'],
      },
      {
        sectionRef: '第4.2.1条',
        heading: '情报板发布“编-审-授-发”受控闭环',
        content:
          '任何面向社会车辆发布的情报板（VMS）信息均须履行“起草编辑 → 审核校对 → 授权批准 → 下发回读确认”四步流程；单黄 LED（128×48）双行文本每行宜不超过 10 个汉字，确保行车视认清晰。',
        keywords: ['情报板', 'VMS', '信息发布', '审核', '下发', '回执', '保通'],
      },
    ],
  },
  {
    id: 'kb-uav-spec',
    title: '自动化机巢无人机沿线巡检作业与空地联动规程',
    category: '施工规范',
    docCode: 'JHGS-UAV-2026-02',
    version: 'V1.1',
    summary: '明确无人机起飞前 5 项飞前检查、最低电量红线、航线审批及与地面视频球机联动取证规范。',
    chunks: [
      {
        sectionRef: '第2.2条',
        heading: '起飞前安全核验与电量阈值',
        content:
          '派发自动化机巢无人机专项或应急巡检任务前，须核验：1）机巢舱盖与气象风速正常（风速 ≤10.8m/s、无中到大雨）；2）飞行器电量 ≥60% 且定位信号正常；3）所选航线处于「已审核」状态，避让高压线与塔吊回转半径。',
        keywords: ['无人机', '机巢', '航线', '飞前检查', '电量', '起飞', '巡检'],
      },
      {
        sectionRef: '第3.5条',
        heading: '空地联动视频复核取证流程',
        content:
          '当高空航拍发现桥梁作业面、料场或边坡异常时，应同步联动临近桩号地面监控球机执行变倍抓拍取证，时间偏差控制在 120 秒内，形成空地互证档案推送至安全/质量闭环模块。',
        keywords: ['无人机', '空地联动', '球机', '视频', '抓拍', '取证', '巡检'],
      },
    ],
  },
];

export async function seedAiAgent(
  db: NodePgDatabase<typeof schema>,
  adminId?: string | null
) {
  // 1. Seed Built-in Knowledge Docs & Clause Chunks (idempotent)
  for (const doc of BUILTIN_KNOWLEDGE_DOCS) {
    await db
      .insert(aiKnowledgeDocs)
      .values({
        id: doc.id,
        title: doc.title,
        category: doc.category,
        docCode: doc.docCode,
        version: doc.version,
        summary: doc.summary,
        chunkCount: doc.chunks.length,
        uploadedBy: '平台预置规范库',
      })
      .onConflictDoUpdate({
        target: aiKnowledgeDocs.id,
        set: {
          title: doc.title,
          category: doc.category,
          docCode: doc.docCode,
          version: doc.version,
          summary: doc.summary,
          chunkCount: doc.chunks.length,
        },
      });

    for (let i = 0; i < doc.chunks.length; i++) {
      const ch = doc.chunks[i];
      const chunkId = `${doc.id}__c${i + 1}`;
      await db
        .insert(aiKnowledgeChunks)
        .values({
          id: chunkId,
          docId: doc.id,
          sectionRef: ch.sectionRef,
          heading: ch.heading,
          content: ch.content,
          keywords: ch.keywords,
          sortOrder: i + 1,
        })
        .onConflictDoUpdate({
          target: aiKnowledgeChunks.id,
          set: {
            sectionRef: ch.sectionRef,
            heading: ch.heading,
            content: ch.content,
            keywords: ch.keywords,
            sortOrder: i + 1,
          },
        });
    }
  }

  // 2. Seed Default Project & User Memories (idempotent)
  const defaultMemories = [
    {
      id: 'mem-proj-sec2-focus',
      scope: 'project',
      userId: adminId ?? null,
      category: 'focus_entity',
      content: '本月指挥部重点盯控对象：二工区「桥梁示例A」主跨箱梁架设（目标月底半幅贯通）与「梁场示例A」冬施蒸汽养生温控。',
      enabled: true,
    },
    {
      id: 'mem-proj-rain-rule',
      scope: 'project',
      userId: adminId ?? null,
      category: 'standing_rule',
      content: '当沿线雨量站近 1 小时降雨量 ≥25mm 或触发气象预警时，分析与处置方案必须同步检查上游情报板诱导与桥头排水核查。',
      enabled: true,
    },
    {
      id: 'mem-proj-material-lesson',
      scope: 'project',
      userId: adminId ?? null,
      category: 'lesson_learned',
      content: '核算备料可用库存时，必须扣除处于「复检中」与「不合格隔离」状态的批次数量，避免虚高可用天数。',
      enabled: true,
    },
    {
      id: 'mem-proj-blacksoil-rule',
      scope: 'project',
      userId: adminId ?? null,
      category: 'standing_rule',
      content: '黑土地保护专题汇报及核查优先引用遥感卷帘影像相交面积与防尘网覆绿整改前后实景证据。',
      enabled: true,
    },
  ];

  for (const m of defaultMemories) {
    await db.insert(aiMemories).values(m).onConflictDoNothing();
  }

  // 3. Seed Initial Patrol Report Snapshot if none exists
  const existingPatrol = await db.select().from(aiPatrolReports).limit(1);
  if (existingPatrol.length === 0) {
    await db.insert(aiPatrolReports).values({
      id: 'PTR-20261202-INIT',
      title: '全线六工区工程态势主动巡检早报（基线快照）',
      triggerType: 'scheduled',
      scopeSectionId: 'all',
      healthScore: 84,
      summary:
        '全线整体建设态势受控（健康度 84/100），但检测到二工区桥梁雨量站降雨超限提醒生效中、部分安全隐患超期未销项以及备料隔离批次待复检，建议优先处置高风险闭环事项。',
      findings: [
        {
          id: 'f-env-rain',
          level: '高',
          domain: '环境与气象',
          sectionId: 'sec2',
          sectionName: '二工区',
          title: '强降雨超限提醒生效（桥梁雨量站 26.0mm/1h）',
          detail: '触发阈值 25mm/1h，已波及二工区桥梁示例A施工面及桥头排水，需联动安全核查与情报板提示。',
          href: '/environment/warning',
          sourceTable: 'env_weather_warnings',
        },
        {
          id: 'f-saf-overdue',
          level: '高',
          domain: '安全管理',
          sectionId: 'sec2',
          sectionName: '二工区',
          title: '存在超期未销项安全隐患与待核实视频AI告警',
          detail: '建议督办责任单位上传整改前后对比并安排监理限时复查销项。',
          href: '/safety/ledger',
          sourceTable: 'safety_hazards',
        },
        {
          id: 'f-mat-quarantine',
          level: '中',
          domain: '全周期备料',
          sectionId: 'sec3',
          sectionName: '三工区',
          title: '存在待确认备料日报及复检隔离批次',
          detail: '需核实隔离批次扣除情况并尽快完成复检，防止影响连续拌合生产。',
          href: '/material/inspect',
          sourceTable: 'material_arrival_batches',
        },
      ],
      suggestedActions: [
        {
          id: 'sa-vms-sec2',
          title: '草拟二工区强降雨保通情报板提示单',
          reason: '依据《极端降雨应急预案》第4.1条，上游情报板应发布雨天施工慢行诱导。',
          riskLevel: 'L1',
          actionType: 'draft_vms_publish',
          params: {
            boardId: 'VMS-BT-A01',
            sectionId: 'sec2',
            title: '二工区K34雨天施工保通提示（AI巡检建议）',
            line1: '雨天路滑 前方施工',
            line2: '请减速慢行 限速60',
            publishImmediately: false,
          },
          adopted: false,
        },
        {
          id: 'sa-uav-bridgeA',
          title: '派发无人机专项复核桥梁示例A排水与边坡',
          reason: '依据《极端降雨应急预案》第4.1条，雨歇窗口期执行空地联动复核。',
          riskLevel: 'L2',
          actionType: 'dispatch_uav_task',
          params: {
            uavId: 'UAV-A01',
            sectionId: 'sec2',
            taskName: '二工区桥梁示例A雨后排水及边坡应急复核',
            target: '桥梁示例A（K34+280）',
            scene: '桥梁专项',
            routeCode: 'HX-QL-A01',
          },
          adopted: false,
        },
        {
          id: 'sa-todo-overdue',
          title: '推送超期隐患与备料隔离联合督办至重点关注',
          reason: '将高优先级风险项纳入指挥部首页重点关注台账限时跟踪。',
          riskLevel: 'L1',
          actionType: 'push_todo_task',
          params: {
            title: '督办二工区强降雨排水核查与超期隐患限时销项',
            sectionName: '二工区',
            dueDate: '2026-12-04',
            category: 'issues',
            statusTone: 'warn',
          },
          adopted: false,
        },
      ],
      unread: true,
      createdBy: '系统主动巡检引擎',
    });
  }

  // Ensure existing default doc check is clean
  const docCheck = await db.select().from(aiKnowledgeDocs).where(eq(aiKnowledgeDocs.id, 'kb-jtg-3650')).limit(1);
  if (docCheck.length > 0) {
    console.log(`[seed-ai-agent] 已初始化 ${BUILTIN_KNOWLEDGE_DOCS.length} 份工程规范/预案文档、${defaultMemories.length} 条默认记忆与主动巡检基线快照。`);
  }
}
