export type CesiumMode = 'interactive' | 'dimmed' | 'opaque';
export type ModuleMode = 'native';

export interface SubPageDef {
  id: string;
  name: string;
  cesiumMode: CesiumMode;
}

export interface SubPageGroupDef {
  id: string;
  label: string;
  subPageIds: string[];
}

export interface ModuleDef {
  id: string;
  code: string;
  name: string;
  shortName?: string;
  mode: ModuleMode;
  showInTopNav: boolean;
  subGroups?: SubPageGroupDef[];
  subPages: SubPageDef[];
}

export const DATE_PRESETS = [
  { date: '2026-11-25', label: '最新一期', progressDelta: 0.0, qualityDelta: 0.0, safetyDelta: 0.0 },
  { date: '2026-11-20', label: '11月下旬初', progressDelta: -1.4, qualityDelta: -0.1, safetyDelta: -0.2 },
  { date: '2026-10-31', label: '10月末归档', progressDelta: -4.8, qualityDelta: -0.3, safetyDelta: -0.5 },
  { date: '2026-09-25', label: '三季度末', progressDelta: -9.6, qualityDelta: -0.6, safetyDelta: -0.9 },
] as const;

export const MODULE_REGISTRY: ModuleDef[] = [
  {
    id: 'home',
    code: '01',
    name: '综合首页',
    mode: 'native',
    showInTopNav: true,
    subPages: [
      { id: 'overview', name: '项目总览', cesiumMode: 'interactive' },
      { id: 'roaming', name: '数字漫游', cesiumMode: 'interactive' },
      { id: 'milestone', name: '建设里程碑', cesiumMode: 'opaque' },
      { id: 'showcase', name: '专题展示', cesiumMode: 'interactive' },
    ],
  },
  {
    id: 'progress',
    code: '02',
    name: '进度管理',
    mode: 'native',
    showInTopNav: true,
    subGroups: [
      { id: 'plan_group', label: '进度管控', subPageIds: ['overview', 'report', 'plan', 'bim'] },
      {
        id: 'measure_group',
        label: '计量协同',
        subPageIds: ['measure-overview', 'measure-sections', 'measure-compare', 'measure-records'],
      },
      { id: 'media_group', label: '现场影像', subPageIds: ['site-media'] },
    ],
    subPages: [
      { id: 'overview', name: '进度总览', cesiumMode: 'opaque' },
      { id: 'report', name: '进度报表', cesiumMode: 'opaque' },
      { id: 'plan', name: '计划与节点', cesiumMode: 'opaque' },
      { id: 'bim', name: 'BIM进度模拟', cesiumMode: 'interactive' },
      { id: 'measure-overview', name: '计量总览', cesiumMode: 'opaque' },
      { id: 'measure-sections', name: '分工区统计', cesiumMode: 'opaque' },
      { id: 'measure-compare', name: '实物进度对照', cesiumMode: 'opaque' },
      { id: 'measure-records', name: '原始记录', cesiumMode: 'opaque' },
      { id: 'site-media', name: '现场影像进度', cesiumMode: 'opaque' },
    ],
  },
  {
    id: 'quality',
    code: '03',
    name: '质量管理',
    mode: 'native',
    showInTopNav: true,
    subPages: [
      { id: 'overview', name: '质量总览', cesiumMode: 'opaque' },
      { id: 'beamYard', name: '智慧梁场', cesiumMode: 'opaque' },
      { id: 'mixing', name: '拌合站', cesiumMode: 'opaque' },
      { id: 'pavement', name: '摊铺碾压', cesiumMode: 'opaque' },
      { id: 'lab', name: '试验室', cesiumMode: 'opaque' },
      { id: 'spectrum', name: '沥青光谱检测', cesiumMode: 'opaque' },
      { id: 'issues', name: '质量预警', cesiumMode: 'opaque' },
      { id: 'trace', name: '质量追溯', cesiumMode: 'opaque' },
      { id: 'video', name: '视频监控', cesiumMode: 'opaque' },
    ],
  },
  {
    id: 'safety',
    code: '04',
    name: '安全管理',
    mode: 'native',
    showInTopNav: true,
    subGroups: [
      { id: 'closed_loop', label: '安全闭环', subPageIds: ['overview', 'risk', 'ai_alert', 'ledger', 'review'] },
      {
        id: 'uav_patrol',
        label: '无人机巡检',
        subPageIds: [
          'uav-overview',
          'uav-devices',
          'uav-tasks',
          'uav-checklist',
          'uav-routes',
          'uav-preflight',
          'uav-live',
          'uav-media',
          'uav-ai',
          'uav-algo-verify',
          'uav-recheck',
          'uav-reports',
        ],
      },
      {
        id: 'video_mon',
        label: '视频监控',
        subPageIds: ['video-directory', 'video-patrol', 'video-playback', 'video-airground'],
      },
    ],
    subPages: [
      { id: 'overview', name: '安全总览', cesiumMode: 'opaque' },
      { id: 'risk', name: '风险点位', cesiumMode: 'dimmed' },
      { id: 'ai_alert', name: '视频AI预警', cesiumMode: 'opaque' },
      { id: 'ledger', name: '隐患台账', cesiumMode: 'opaque' },
      { id: 'review', name: '整改复查', cesiumMode: 'opaque' },
      { id: 'uav-overview', name: '巡检总览', cesiumMode: 'interactive' },
      { id: 'uav-devices', name: '设备资源', cesiumMode: 'opaque' },
      { id: 'uav-tasks', name: '任务计划', cesiumMode: 'opaque' },
      { id: 'uav-checklist', name: '检查清单', cesiumMode: 'opaque' },
      { id: 'uav-routes', name: '航线规划', cesiumMode: 'interactive' },
      { id: 'uav-preflight', name: '飞前检查', cesiumMode: 'opaque' },
      { id: 'uav-live', name: '飞行监控', cesiumMode: 'opaque' },
      { id: 'uav-media', name: '影像成果', cesiumMode: 'opaque' },
      { id: 'uav-ai', name: '智能判读', cesiumMode: 'opaque' },
      { id: 'uav-algo-verify', name: '算法适用性验证', cesiumMode: 'opaque' },
      { id: 'uav-recheck', name: '复查', cesiumMode: 'opaque' },
      { id: 'uav-reports', name: '报告档案', cesiumMode: 'opaque' },
      { id: 'video-directory', name: '设备目录', cesiumMode: 'opaque' },
      { id: 'video-patrol', name: '视频巡查', cesiumMode: 'opaque' },
      { id: 'video-playback', name: '历史录像', cesiumMode: 'opaque' },
      { id: 'video-airground', name: '空地联动', cesiumMode: 'opaque' },
    ],
  },
  {
    id: 'pingan',
    code: '05',
    name: '平安百年品质工程',
    shortName: '平安百年',
    mode: 'native',
    showInTopNav: true,
    subPages: [
      { id: 'showcase', name: '项目展示', cesiumMode: 'opaque' },
      { id: 'topics', name: '专题管理', cesiumMode: 'opaque' },
    ],
  },
  {
    id: 'lifecycle',
    code: '06',
    name: '全周期管理',
    mode: 'native',
    showInTopNav: true,
    subGroups: [
      { id: 'staff_group', label: '人员管理', subPageIds: ['org', 'attendance'] },
      { id: 'machine_group', label: '机械管理', subPageIds: ['equipment', 'key-archive'] },
      {
        id: 'material_group',
        label: '全周期备料',
        subPageIds: ['material-overview', 'material-report', 'material-yard', 'material-inspect'],
      },
    ],
    subPages: [
      { id: 'org', name: '组织与人员', cesiumMode: 'opaque' },
      { id: 'attendance', name: '岗位与考勤', cesiumMode: 'opaque' },
      { id: 'equipment', name: '机械设备', cesiumMode: 'opaque' },
      { id: 'key-archive', name: '重点机械档案', cesiumMode: 'opaque' },
      { id: 'material-overview', name: '备料总览', cesiumMode: 'opaque' },
      { id: 'material-report', name: '报表管理', cesiumMode: 'opaque' },
      { id: 'material-yard', name: '料场详情', cesiumMode: 'opaque' },
      { id: 'material-inspect', name: '检验与现场关联', cesiumMode: 'opaque' },
    ],
  },
  {
    id: 'speed',
    code: '07',
    name: '智慧提速专题',
    shortName: '智慧提速',
    mode: 'native',
    showInTopNav: true,
    subPages: [
      { id: 'traffic', name: '交通运行', cesiumMode: 'interactive' },
      { id: 'algorithm', name: '算法研判', cesiumMode: 'opaque' },
      { id: 'strategy', name: '速度策略', cesiumMode: 'opaque' },
      { id: 'feedback', name: '执行反馈', cesiumMode: 'opaque' },
      { id: 'replay', name: '场景回放', cesiumMode: 'interactive' },
    ],
  },
  {
    id: 'publish',
    code: '08',
    name: '信息发布',
    mode: 'native',
    showInTopNav: true,
    subPages: [
      { id: 'overview', name: '情报板总览', cesiumMode: 'opaque' },
      { id: 'templates', name: '内容模板', cesiumMode: 'opaque' },
      { id: 'review', name: '审核发布', cesiumMode: 'opaque' },
      { id: 'plans', name: '联动预案', cesiumMode: 'opaque' },
      { id: 'receipts', name: '回执记录', cesiumMode: 'opaque' },
    ],
  },
  {
    id: 'traffic',
    code: '09',
    name: '施工保通与交通组织',
    shortName: '施工保通',
    mode: 'native',
    showInTopNav: true,
    subPages: [
      { id: 'scheme', name: '保通方案与导改', cesiumMode: 'opaque' },
      { id: 'monitor', name: '瓶颈运行监测', cesiumMode: 'opaque' },
      { id: 'los', name: '服务水平研判', cesiumMode: 'opaque' },
      { id: 'speed', name: '分段调速与诱导', cesiumMode: 'opaque' },
      { id: 'patrol', name: '保通巡查与处置', cesiumMode: 'opaque' },
      { id: 'feedback', name: '执行反馈与评估', cesiumMode: 'opaque' },
    ],
  },
  {
    id: 'environment',
    code: '10',
    name: '环境监测',
    mode: 'native',
    showInTopNav: true,
    subPages: [
      { id: 'weather', name: '天气汇报', cesiumMode: 'interactive' },
      { id: 'overview', name: '保护总览', cesiumMode: 'opaque' },
      { id: 'parcels', name: '地块与影像', cesiumMode: 'opaque' },
      { id: 'inspection', name: '核查整改', cesiumMode: 'opaque' },
    ],
  },
  {
    id: 'system',
    code: '11',
    name: '系统管理',
    mode: 'native',
    showInTopNav: true,
    subPages: [
      { id: 'base', name: '基础资料', cesiumMode: 'opaque' },
      { id: 'rbac', name: '用户权限', cesiumMode: 'opaque' },
      { id: 'integration', name: '系统接入', cesiumMode: 'opaque' },
      { id: 'metrics', name: '指标口径', cesiumMode: 'opaque' },
      { id: 'content', name: '内容配置', cesiumMode: 'opaque' },
      { id: 'logs', name: '日志档案', cesiumMode: 'opaque' },
    ],
  },
  {
    id: 'ai',
    code: '12',
    name: 'AI 小助手',
    mode: 'native',
    showInTopNav: false,
    subPages: [
      { id: 'exhibition', name: '展厅讲解', cesiumMode: 'opaque' },
      { id: 'analysis', name: '管理研判', cesiumMode: 'opaque' },
      { id: 'field', name: '一线办理', cesiumMode: 'opaque' },
      { id: 'center', name: '智能体中心', cesiumMode: 'opaque' },
    ],
  },
  {
    id: 'operations',
    code: '13',
    name: '运营预留模块',
    shortName: '运营预留',
    mode: 'native',
    showInTopNav: true,
    subPages: [
      { id: 'maintenance', name: '养护管理', cesiumMode: 'opaque' },
      { id: 'electromechanical', name: '机电运维', cesiumMode: 'opaque' },
    ],
  },
];

export const LEGACY_ROUTE_REDIRECTS: Record<string, string> = {
  '/progress/bim_a': '/progress/bim?scheme=a',
  '/progress/bim_b': '/progress/bim?scheme=b',
  '/measure': '/progress/measure-overview',
  '/measure/overview': '/progress/measure-overview',
  '/measure/sectionStats': '/progress/measure-sections',
  '/measure/physicalCompare': '/progress/measure-compare',
  '/measure/rawRecords': '/progress/measure-records',
  '/uav': '/safety/uav-overview',
  '/uav/overview': '/safety/uav-overview',
  '/uav/tasks': '/safety/uav-tasks',
  '/uav/routes': '/safety/uav-routes',
  '/uav/live': '/safety/uav-live',
  '/uav/hazards': '/safety/uav-ai',
  '/uav/reports': '/safety/uav-reports',
  '/video': '/safety/video-directory',
  '/video/directory': '/safety/video-directory',
  '/video/patrol': '/safety/video-patrol',
  '/video/playback': '/safety/video-playback',
  '/video/airground': '/safety/video-airground',
  '/video/ai_analysis': '/safety/ai_alert',
  '/staff': '/lifecycle/org',
  '/staff/org': '/lifecycle/org',
  '/staff/attendance': '/lifecycle/attendance',
  '/machine': '/lifecycle/equipment',
  '/machine/equipment': '/lifecycle/equipment',
  '/machine/keyArchive': '/lifecycle/key-archive',
  '/material': '/lifecycle/material-overview',
  '/material/overview': '/lifecycle/material-overview',
  '/material/report': '/lifecycle/material-report',
  '/material/yard': '/lifecycle/material-yard',
  '/material/inspect': '/lifecycle/material-inspect',
  '/environment/monitor': '/environment/weather',
  '/environment/warning': '/environment/weather?tab=warnings',
  '/blacksoil': '/environment/overview',
  '/blacksoil/overview': '/environment/overview',
  '/blacksoil/parcels': '/environment/parcels',
  '/blacksoil/inspection': '/environment/inspection',
  '/blacksoil/compare': '/environment/parcels',
};

export function resolveLegacyRedirect(moduleId: string, subPageId?: string): string | null {
  if (subPageId) {
    const exact = LEGACY_ROUTE_REDIRECTS[`/${moduleId}/${subPageId}`];
    if (exact) return exact;
  }
  return LEGACY_ROUTE_REDIRECTS[`/${moduleId}`] ?? null;
}

export function getModuleDef(moduleId: string): ModuleDef | undefined {
  return MODULE_REGISTRY.find((m) => m.id === moduleId);
}

export function getSubPageDef(moduleId: string, subPageId?: string): { mod: ModuleDef; sub: SubPageDef } | undefined {
  const mod = getModuleDef(moduleId);
  if (!mod) return undefined;
  const sub = mod.subPages.find((s) => s.id === subPageId) ?? mod.subPages[0];
  if (!sub) return undefined;
  return { mod, sub };
}

export function getSubPageGroup(mod: ModuleDef, subPageId: string): SubPageGroupDef | null {
  if (!mod.subGroups?.length) return null;
  return mod.subGroups.find((g) => g.subPageIds.includes(subPageId)) ?? mod.subGroups[0];
}

export function getAllPageCatalog() {
  return MODULE_REGISTRY.flatMap((m) =>
    m.subPages.map((s) => ({
      mod: m.id,
      modCode: m.code,
      modName: m.name,
      sub: s.id,
      name: s.name,
      mode: m.mode,
      href: `/${m.id}/${s.id}`,
    }))
  );
}
