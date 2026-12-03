import { MODULE_REGISTRY } from '@/lib/modules/registry';

export interface SafeRouteTarget {
  href: string;
  moduleId: string;
  moduleName: string;
  subPageId: string;
  subPageName: string;
}

const VALID_ROUTE_SET = new Set<string>();
const ROUTE_META_MAP = new Map<string, SafeRouteTarget>();

for (const mod of MODULE_REGISTRY) {
  for (const sub of mod.subPages) {
    const href = `/${mod.id}/${sub.id}`;
    VALID_ROUTE_SET.add(href);
    ROUTE_META_MAP.set(href, {
      href,
      moduleId: mod.id,
      moduleName: mod.name,
      subPageId: sub.id,
      subPageName: sub.name,
    });
  }
}

const ROUTE_ALIAS_ENTRIES: Array<{ keywords: string[]; href: string }> = [
  { keywords: ['现场影像进度', '现场影像', '形象进度影像'], href: '/progress/site-media' },
  { keywords: ['分工区统计', '合同段计量'], href: '/progress/measure-sections' },
  { keywords: ['实物进度对照', '实物对照'], href: '/progress/measure-compare' },
  { keywords: ['原始记录', '计量单据'], href: '/progress/measure-records' },
  { keywords: ['计量管理', '计量总览', '计量支付'], href: '/progress/measure-overview' },
  { keywords: ['bim进度', 'bim模拟', '4d bim', 'bim方案a', 'bim方案b'], href: '/progress/bim' },
  { keywords: ['进度报表', '月报上传', '进度月报'], href: '/progress/report' },
  { keywords: ['计划与节点', '关键节点', '进度计划', '滞后节点'], href: '/progress/plan' },
  { keywords: ['进度管理', '进度总览', '进度分析'], href: '/progress/overview' },
  { keywords: ['质量视频', '质量监控', '试验室视频', '拌合站视频'], href: '/quality/video' },
  { keywords: ['智慧梁场', '梁场', '预制梁'], href: '/quality/beamYard' },
  { keywords: ['拌合站(沥青)', '拌合站(水泥混凝土)', '拌合站(水稳)', '拌合站', '混凝土拌合'], href: '/quality/mixing' },
  { keywords: ['摊铺碾压', '路面摊铺'], href: '/quality/pavement' },
  { keywords: ['试验室', '试验检测'], href: '/quality/lab' },
  { keywords: ['沥青光谱', '光谱检测'], href: '/quality/spectrum' },
  { keywords: ['质量预警', '质量问题'], href: '/quality/issues' },
  { keywords: ['质量追溯', '质量溯源'], href: '/quality/trace' },
  { keywords: ['质量管理', '质量总览'], href: '/quality/overview' },
  { keywords: ['算法适用性验证', '算法验证'], href: '/safety/uav-algo-verify' },
  { keywords: ['无人机设备资源', '设备资源', '机巢'], href: '/safety/uav-devices' },
  { keywords: ['检查清单', '无人机清单'], href: '/safety/uav-checklist' },
  { keywords: ['飞前检查'], href: '/safety/uav-preflight' },
  { keywords: ['影像成果', '无人机影像'], href: '/safety/uav-media' },
  { keywords: ['无人机复查', '原位复查'], href: '/safety/uav-recheck' },
  { keywords: ['无人机航线', '航线规划'], href: '/safety/uav-routes' },
  { keywords: ['无人机任务', '任务计划', '巡检任务'], href: '/safety/uav-tasks' },
  { keywords: ['飞行监控', '实时巡检', '无人机实时'], href: '/safety/uav-live' },
  { keywords: ['智能判读', '无人机隐患', '巡检隐患'], href: '/safety/uav-ai' },
  { keywords: ['报告档案', '巡检报告'], href: '/safety/uav-reports' },
  { keywords: ['巡检总览', '无人机巡检', '无人机'], href: '/safety/uav-overview' },
  { keywords: ['视频巡查'], href: '/safety/video-patrol' },
  { keywords: ['历史录像', '录像回放'], href: '/safety/video-playback' },
  { keywords: ['空地联动'], href: '/safety/video-airground' },
  { keywords: ['设备目录', '视频监控', '摄像机'], href: '/safety/video-directory' },
  { keywords: ['风险点位', '重大风险'], href: '/safety/risk' },
  { keywords: ['视频ai预警', 'ai预警', 'ai告警', '视频判读'], href: '/safety/ai_alert' },
  { keywords: ['隐患台账', '安全隐患', '隐患整改'], href: '/safety/ledger' },
  { keywords: ['整改复查', '隐患复查'], href: '/safety/review' },
  { keywords: ['安全管理', '安全总览'], href: '/safety/overview' },
  { keywords: ['专题管理', '课题管理'], href: '/pingan/topics' },
  { keywords: ['平安百年', '品质工程', '平安工地', '平安百年品质工程'], href: '/pingan/showcase' },
  { keywords: ['岗位与考勤', '考勤异常', '考勤'], href: '/lifecycle/attendance' },
  { keywords: ['人员管理', '组织与人员', '参建单位'], href: '/lifecycle/org' },
  { keywords: ['重点机械档案', '机械档案', '架桥机档案'], href: '/lifecycle/key-archive' },
  { keywords: ['机械管理', '机械设备', '设备台账'], href: '/lifecycle/equipment' },
  { keywords: ['备料报表', '报表管理', '备料日报'], href: '/lifecycle/material-report' },
  { keywords: ['料场详情', '料场'], href: '/lifecycle/material-yard' },
  { keywords: ['检验与现场关联', '批次检验', '备料批次'], href: '/lifecycle/material-inspect' },
  { keywords: ['全周期管理', '备料管理', '全周期备料', '备料总览', '备料缺口'], href: '/lifecycle/material-overview' },
  { keywords: ['算法研判'], href: '/speed/algorithm' },
  { keywords: ['速度策略', '限速策略'], href: '/speed/strategy' },
  { keywords: ['执行反馈'], href: '/speed/feedback' },
  { keywords: ['场景回放'], href: '/speed/replay' },
  { keywords: ['智慧提速', '交通运行'], href: '/speed/traffic' },
  { keywords: ['内容模板', '情报板模板'], href: '/publish/templates' },
  { keywords: ['审核发布', '情报板发布', '发布单'], href: '/publish/review' },
  { keywords: ['联动预案'], href: '/publish/plans' },
  { keywords: ['回执记录'], href: '/publish/receipts' },
  { keywords: ['信息发布', '情报板总览', '情报板', 'vms'], href: '/publish/overview' },
  { keywords: ['瓶颈运行监测', '瓶颈监测'], href: '/traffic/monitor' },
  { keywords: ['服务水平研判', '服务水平', 'los'], href: '/traffic/los' },
  { keywords: ['分段调速与诱导', '保通调速'], href: '/traffic/speed' },
  { keywords: ['保通巡查'], href: '/traffic/patrol' },
  { keywords: ['执行反馈与评估'], href: '/traffic/feedback' },
  { keywords: ['保通方案', '施工保通', '施工保通与交通组织', '交通导改'], href: '/traffic/scheme' },
  { keywords: ['黑土地对比', '黑土地影像', '遥感影像对比', '/blacksoil/compare', '地块与影像', '影像对比'], href: '/environment/parcels' },
  { keywords: ['黑土地整改', '黑土地核查', '核查整改', '环境核查', '环境整改'], href: '/environment/inspection' },
  { keywords: ['黑土地总览', '黑土地保护', '保护总览', '黑土地'], href: '/environment/overview' },
  { keywords: ['天气汇报', '灾害天气', '天气预警', '降雨预警', '环境监测', '沿线环境', '气象站', '雨量站'], href: '/environment/weather' },
  { keywords: ['建设里程碑', '里程碑对比', '里程碑'], href: '/home/milestone' },
  { keywords: ['数字漫游', '沿线漫游', '漫游'], href: '/home/roaming' },
  { keywords: ['专题展示'], href: '/home/showcase' },
  { keywords: ['综合首页', '项目总览', '三维沙盘', '全线沙盘'], href: '/home/overview' },
  { keywords: ['用户权限', 'rbac'], href: '/system/rbac' },
  { keywords: ['系统接入'], href: '/system/integration' },
  { keywords: ['指标口径'], href: '/system/metrics' },
  { keywords: ['内容配置'], href: '/system/content' },
  { keywords: ['日志档案', '审计日志'], href: '/system/logs' },
  { keywords: ['系统管理', '基础资料'], href: '/system/base' },
  { keywords: ['智能体中心', '主动巡检', '巡检早报', '规范知识库', '知识库', '长期记忆', '执行轨迹', '运行监控'], href: '/ai/center' },
  { keywords: ['展厅讲解', 'ai展厅'], href: '/ai/exhibition' },
  { keywords: ['管理研判', 'ai研判'], href: '/ai/analysis' },
  { keywords: ['一线办理', 'ai办理'], href: '/ai/field' },
  { keywords: ['养护管理', '病害记录', '养护巡查', '养护计划'], href: '/operations/maintenance' },
  { keywords: ['机电运维', '故障报修', '机电设备台账'], href: '/operations/electromechanical' },
  { keywords: ['运营预留', '运营管理', '北龙'], href: '/operations/maintenance' },
];

export function isValidPlatformRoute(href: string): boolean {
  return VALID_ROUTE_SET.has(href);
}

export function getRouteMeta(href: string): SafeRouteTarget | null {
  return ROUTE_META_MAP.get(href) ?? null;
}

/**
 * Strictly resolve a module/subPage pair or natural-language route query into
 * an existing platform route from MODULE_REGISTRY. Never returns a 404 path.
 */
export function resolveSafeRoute(
  moduleOrQuery: string,
  subPageId?: string
): SafeRouteTarget | null {
  const rawMod = (moduleOrQuery ?? '').trim();
  const rawSub = (subPageId ?? '').trim();

  if (rawMod.startsWith('/')) {
    const direct = ROUTE_META_MAP.get(rawMod);
    if (direct) return direct;
  }

  if (rawMod && rawSub) {
    const candidate = `/${rawMod}/${rawSub}`;
    const direct = ROUTE_META_MAP.get(candidate);
    if (direct) return direct;
  }

  const modDef = MODULE_REGISTRY.find(
    (m) => m.id === rawMod || m.name === rawMod || m.name.includes(rawMod)
  );
  if (modDef && modDef.subPages.length) {
    const subDef =
      (rawSub
        ? modDef.subPages.find(
            (s) =>
              s.id === rawSub ||
              s.name === rawSub ||
              s.id.toLowerCase() === rawSub.toLowerCase()
          )
        : undefined) ?? modDef.subPages[0];
    return ROUTE_META_MAP.get(`/${modDef.id}/${subDef.id}`) ?? null;
  }

  const combined = `${rawMod} ${rawSub}`.toLowerCase();
  for (const entry of ROUTE_ALIAS_ENTRIES) {
    if (entry.keywords.some((kw) => combined.includes(kw.toLowerCase()))) {
      return ROUTE_META_MAP.get(entry.href) ?? null;
    }
  }

  // Fallback check against any subPage name
  for (const mod of MODULE_REGISTRY) {
    for (const sub of mod.subPages) {
      if (combined.includes(sub.name.toLowerCase())) {
        return ROUTE_META_MAP.get(`/${mod.id}/${sub.id}`) ?? null;
      }
    }
  }

  return null;
}

export function getRouteCatalogSummary(): string {
  return MODULE_REGISTRY.map(
    (m) => `${m.id}(${m.name}): ${m.subPages.map((s) => `${s.id}[${s.name}]`).join(', ')}`
  ).join('\n');
}
