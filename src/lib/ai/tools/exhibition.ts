import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { pinganTopics, poiObjects, safetyHazards, workSections } from '@/db/schema';
import { ROAMING_STATIONS } from '@/lib/modules/platform-data';
import { makeEvidence } from '@/lib/ai/tools/helpers';
import type { CesiumFlyCard, ExhibitionSceneItem, ExhibitionTourCard } from '@/lib/ai/types';

export type ExhibitionTheme = 'overview' | 'sec2_highlights' | 'quality_safety' | 'smart_highway';

export async function runComposeExhibitionTour(params: {
  theme?: ExhibitionTheme;
  sectionId?: string;
}): Promise<ExhibitionTourCard> {
  const theme = params.theme ?? 'overview';
  const [sections, pois, topics, hazards] = await Promise.all([
    db.select().from(workSections).orderBy(asc(workSections.sortOrder)),
    db.select().from(poiObjects),
    db.select().from(pinganTopics).orderBy(asc(pinganTopics.sortOrder)),
    db.select().from(safetyHazards),
  ]);

  const sec2 = sections.find((s) => s.id === 'sec2') ?? sections[1] ?? sections[0];
  const bridgeA = pois.find((p) => p.id === 'bridgeA');
  const beamYardA = pois.find((p) => p.id === 'beamYardA');
  const batchPlantA = pois.find((p) => p.id === 'batchPlantA');
  const closedCount = hazards.filter((h) => h.status === '已销项').length;
  const closedPct = hazards.length > 0 ? ((closedCount / hazards.length) * 100).toFixed(1) : '96.2';

  const avgSubgrade =
    sections.length > 0
      ? (sections.reduce((s, x) => s + (x.progressMetrics[0] ?? 0), 0) / sections.length).toFixed(1)
      : '72.8';
  const avgBridge =
    sections.length > 0
      ? (sections.reduce((s, x) => s + (x.progressMetrics[1] ?? 0), 0) / sections.length).toFixed(1)
      : '63.4';

  const scenes: ExhibitionSceneItem[] = [];

  if (theme === 'sec2_highlights') {
    scenes.push(
      {
        sceneNo: 1,
        title: '二工区全段廊道总览',
        sectionName: sec2?.name ?? '二工区',
        stake: sec2?.stakeRange ?? 'K24+500 ~ K48+200',
        narration: `各位领导、来宾，现在沙盘切换至${sec2?.name ?? '二工区'}（${sec2?.stakeRange ?? 'K24+500 ~ K48+200'}）。目前该工区路基完成${sec2?.progressMetrics[0] ?? 74.6}%、桥梁完成${sec2?.progressMetrics[1] ?? 66.8}%、智慧场站完成${sec2?.progressMetrics[3] ?? 91.2}%，是全线标准化示范标段。`,
        keyStats: [`路基 ${sec2?.progressMetrics[0] ?? 74.6}%`, `桥梁 ${sec2?.progressMetrics[1] ?? 66.8}%`, `场站 ${sec2?.progressMetrics[3] ?? 91.2}%`],
        cesiumTarget: { targetType: 'section', targetId: 'sec2', label: '二工区全段视角' },
      },
      {
        sceneNo: 2,
        title: '拌合站示例A · 绿色智能供料',
        sectionName: '二工区',
        stake: batchPlantA?.stake ?? 'K33+860 右侧',
        narration: `这里是${batchPlantA?.name ?? '拌合站示例A'}（${batchPlantA?.stake ?? 'K33+860'}），采用全封闭环保机组，目前${batchPlantA?.metrics.beamsDone ?? '累计产能 9.4万 m³'}，配比与出料温度实时联网监控。`,
        keyStats: [batchPlantA?.metrics.length ?? '双 HZS180 机组', batchPlantA?.metrics.progress ?? '88.9%'],
        cesiumTarget: { targetType: 'poi', targetId: 'batchPlantA', label: '拌合站示例A' },
      },
      {
        sceneNo: 3,
        title: '桥梁示例A · 主跨预制箱梁架设',
        sectionName: '二工区',
        stake: bridgeA?.stake ?? 'K34+280',
        narration: `前方是二工区控制性工程${bridgeA?.name ?? '桥梁示例A'}，全长${bridgeA?.metrics.length ?? '684 m'}，当前正处于${bridgeA?.stage ?? '梁板架设'}阶段，已完成${bridgeA?.metrics.beamsDone ?? '56 / 80 片'}箱梁架设。`,
        keyStats: [bridgeA?.metrics.length ?? '684 m', bridgeA?.metrics.beamsDone ?? '56 / 80 片'],
        cesiumTarget: { targetType: 'poi', targetId: 'bridgeA', label: '桥梁示例A' },
      },
      {
        sceneNo: 4,
        title: '梁场示例A · 工业化智慧生产',
        sectionName: '二工区',
        stake: beamYardA?.stake ?? 'K35+120 右侧',
        narration: `紧邻桥梁的是${beamYardA?.name ?? '梁场示例A'}，已完成预制${beamYardA?.metrics.beamsDone ?? '218 / 240 片'}，全面推行自动喷淋养护与智能张拉压浆闭环管控。`,
        keyStats: [beamYardA?.metrics.progress ?? '91.2%', beamYardA?.metrics.beamsDone ?? '218 / 240 片'],
        cesiumTarget: { targetType: 'poi', targetId: 'beamYardA', label: '梁场示例A' },
      }
    );
  } else if (theme === 'quality_safety') {
    const stationById = (id: string) => ROAMING_STATIONS.find((s) => s.id === id);
    const brTongken = stationById('br_l4');
    const icBaiquan = stationById('ic_baiquan');
    const avgQuality =
      sections.length > 0
        ? (sections.reduce((s, x) => s + (x.qualityMetrics[0] ?? 99), 0) / sections.length).toFixed(1)
        : '99.3';

    scenes.push(
      {
        sceneNo: 1,
        title: '平安百年品质工程总创建体系',
        sectionName: '全线六工区',
        stake: 'K0+000 ~ K146+800',
        narration: `围绕「平安百年品质工程」创建目标，吉黑高速明北段共立项推进${topics.length}项品质攻关专题，涵盖工业化建造、品质提升、智慧提速与绿色低碳四大方向，全线桩基与主体质量合格率稳定在${avgQuality}%以上。`,
        keyStats: [`品质专题 ${topics.length} 项`, `质量合格率 ${avgQuality}%`],
        cesiumTarget: { targetType: 'overview', targetId: 'overview', label: '全线三维沙盘' },
      },
      {
        sceneNo: 2,
        title: '梁场示例A · 工业化精准张拉与养护',
        sectionName: '二工区',
        stake: beamYardA?.stake ?? 'K35+120 右侧',
        narration: `在${beamYardA?.name ?? '梁场示例A'}，智能张拉、智能压浆与冬季蒸汽喷淋养护全流程数据自动采集留痕，已高质量完成${beamYardA?.metrics.beamsDone ?? '218 / 240 片'}预制任务。`,
        keyStats: [beamYardA?.metrics.beamsDone ?? '218 / 240 片', '全自动数据留痕'],
        cesiumTarget: { targetType: 'poi', targetId: 'beamYardA', label: '梁场示例A' },
      },
      {
        sceneNo: 3,
        title: '通肯河大桥 · 风险管控与空地一体安全闭环',
        sectionName: '三工区',
        stake: brTongken?.stake ?? 'K71+200',
        narration: `针对跨河桥梁高墩、架梁等危大工程，平台整合视频AI识别、无人机自主巡检与人工整改复查闭环，全线安全隐患闭环销项率已达${closedPct}%。`,
        keyStats: [`隐患闭环率 ${closedPct}%`, '空地协同盯控'],
        cesiumTarget: { targetType: 'roamingStation', targetId: 'br_l4', label: '通肯河大桥' },
      },
      {
        sceneNo: 4,
        title: '黑土地保护与绿色耐久工程示范',
        sectionName: '四工区 · 拜泉互通段',
        stake: icBaiquan?.stake ?? 'K87+350',
        narration: `在${icBaiquan?.name ?? '拜泉互通立交'}及沿线耕作区，施工期同步执行表土剥离集中堆存与防护复垦，结合沿线气象雨量站实时预警，保障高寒黑土区高速公路绿色耐久运行。`,
        keyStats: ['表土剥离复垦', '环境超限联动核查'],
        cesiumTarget: { targetType: 'roamingStation', targetId: 'ic_baiquan', label: '拜泉互通立交' },
      }
    );
  } else if (theme === 'smart_highway') {
    const stationById = (id: string) => ROAMING_STATIONS.find((s) => s.id === id);
    const icTongda = stationById('ic_tongda');
    const icJianhua = stationById('ic_jianhua');

    scenes.push(
      {
        sceneNo: 1,
        title: '全线数字孪生三维底座（Cesium + 4D BIM）',
        sectionName: '全线六工区',
        stake: 'K0+000 ~ K146+800',
        narration: `本平台构建了146.8公里吉黑高速明北段三维实景沙盘，集成4座互通立交、26座主线新建桥梁与16套分工序4D BIM模型，实现宏观廊道与微观工序的一键穿透查看。`,
        keyStats: ['146.8 km 实景', '4D BIM 分工序模拟'],
        cesiumTarget: { targetType: 'overview', targetId: 'overview', label: '全线三维沙盘' },
      },
      {
        sceneNo: 2,
        title: '拌合站与智慧场站物联感知',
        sectionName: '二工区',
        stake: batchPlantA?.stake ?? 'K33+860 右侧',
        narration: `以${batchPlantA?.name ?? '拌合站示例A'}与${beamYardA?.name ?? '梁场示例A'}为代表，生产配合比、温度偏差、试验室哈希报告及沥青光谱检测数据实时入库，异常自动触发闭环预警。`,
        keyStats: [batchPlantA?.metrics.beamsDone ?? '9.4万 m³', '物联网实时直采'],
        cesiumTarget: { targetType: 'poi', targetId: 'batchPlantA', label: '拌合站示例A' },
      },
      {
        sceneNo: 3,
        title: '通达互通 · 智慧提速与施工保通联动',
        sectionName: '二工区',
        stake: icTongda?.stake ?? 'K40+370',
        narration: `依托雷视融合断面监测与排队预测算法，平台在${icTongda?.name ?? '通达互通立交'}等重点保通路段实施分车道限速引导与情报板联动发布，所有控制指令均经人工确认后安全下发。`,
        keyStats: ['雷视融合预测', '分车道限速诱导'],
        cesiumTarget: { targetType: 'roamingStation', targetId: 'ic_tongda', label: '通达互通立交' },
      },
      {
        sceneNo: 4,
        title: '建华枢纽 · 无人机空地协同收官冲刺',
        sectionName: '六工区',
        stake: icJianhua?.stake ?? 'K143+860',
        narration: `在终点${icJianhua?.name ?? '建华枢纽互通'}（${icJianhua?.stake ?? 'K143+860'}），无人机场自主按航线巡检并自动关联地面高清视频取证，为全线贯通提供全天候数字化感知支撑。`,
        keyStats: ['无人机场自主巡检', 'AI 智能辅助研判'],
        cesiumTarget: { targetType: 'roamingStation', targetId: 'ic_jianhua', label: '建华枢纽互通' },
      }
    );
  } else {
    const stationById = (id: string) => ROAMING_STATIONS.find((s) => s.id === id);
    const icMingshui = stationById('ic_mingshui');
    const brTongken = stationById('br_l4');

    scenes.push(
      {
        sceneNo: 1,
        title: '全线数字孪生总览（146.8 km）',
        sectionName: '全线六工区',
        stake: 'K0+000 ~ K146+800',
        narration: `欢迎各位领导莅临指导！G1211吉黑高速明水至北安段全长146.8公里，划分六个施工工区。截至当前，全线路基平均完成${avgSubgrade}%、桥梁平均完成${avgBridge}%，全线进度、质量、安全与生态监测已实现一张图穿透管理。`,
        keyStats: ['全长 146.8 km', `路基均值 ${avgSubgrade}%`, `桥梁均值 ${avgBridge}%`],
        cesiumTarget: { targetType: 'overview', targetId: 'overview', label: '全线三维沙盘' },
      },
      {
        sceneNo: 2,
        title: icMingshui?.name ?? '明水枢纽互通起点段',
        sectionName: '一工区',
        stake: icMingshui?.stake ?? 'BK2+940',
        narration: `这里是项目起点${icMingshui?.name ?? '明水枢纽互通'}（${icMingshui?.stake ?? 'BK2+940'}），${icMingshui?.desc ?? '双层枢纽立交匝道与收费站建设有序推进'}，打通区域高速路网快速转换通道。`,
        keyStats: ['一工区标杆', icMingshui?.stage ?? '双层枢纽立交'],
        cesiumTarget: { targetType: 'roamingStation', targetId: 'ic_mingshui', label: '明水枢纽互通' },
      },
      {
        sceneNo: 3,
        title: '二工区智慧场站与桥梁施工示范',
        sectionName: '二工区',
        stake: bridgeA?.stake ?? 'K34+280',
        narration: `沙盘飞抵二工区控制性工程${bridgeA?.name ?? '桥梁示例A'}与${beamYardA?.name ?? '梁场示例A'}。目前桥梁已架设${bridgeA?.metrics.beamsDone ?? '56 / 80 片'}，智慧梁场完成${beamYardA?.metrics.beamsDone ?? '218 / 240 片'}，工序可追溯、数据全上链。`,
        keyStats: [bridgeA?.metrics.beamsDone ?? '56 / 80 片', beamYardA?.metrics.progress ?? '91.2%'],
        cesiumTarget: { targetType: 'poi', targetId: 'bridgeA', label: '桥梁示例A' },
      },
      {
        sceneNo: 4,
        title: '建管运一体收尾 · 绿色示范与运营预留演进',
        sectionName: '全线收官 · 建管运一体',
        stake: brTongken?.stake ?? 'K71+200 → K146+800',
        narration: `围绕「平安百年品质工程」创建，平台已立项推进${topics.length}项品质专题，叠加无人机巡检、一源多用影像、天气联动与黑土地表土剥离复垦全周期保护，安全隐患销项率达${closedPct}%。同时平台并非建设期一次性大屏，已在「13 运营预留模块」预留养护管理与机电运维位置及北龙对接接口，实现建管运一体化平滑演进。`,
        keyStats: [`品质专题 ${topics.length} 项`, `隐患闭环 ${closedPct}%`, '建管运一体预留'],
        cesiumTarget: { targetType: 'roamingStation', targetId: 'br_l4', label: '通肯河大桥' },
      }
    );
  }

  const themeLabels: Record<ExhibitionTheme, string> = {
    overview: '全线建设成果汇报导览（4幕）',
    sec2_highlights: '二工区重点工程与智慧场站专题讲解（4幕）',
    quality_safety: '平安百年品质工程与安全闭环导览（4幕）',
    smart_highway: '智慧建造与数字化孪生汇报导览（4幕）',
  };

  return {
    cardType: 'exhibition_tour',
    themeTitle: themeLabels[theme],
    totalScenes: scenes.length,
    summary: `已基于 PostgreSQL 最新业务指标编排 ${scenes.length} 幕展厅解说脚本，点击每幕可切换 Cesium 三维沙盘视角或语音播报。`,
    scenes,
    _evidence: makeEvidence({
      sources: ['work_sections', 'poi_objects', 'pingan_topics', 'safety_hazards'],
      recordCount: sections.length + pois.length + topics.length,
    }),
  };
}

export function runFlyCesiumCamera(params: {
  targetType: 'overview' | 'section' | 'poi' | 'roamingStation';
  targetId: string;
  label: string;
}): CesiumFlyCard {
  return {
    cardType: 'cesium_fly',
    clientAction: 'flyCesium',
    targetType: params.targetType,
    targetId: params.targetId,
    label: params.label,
    executed: true,
  };
}
