import type { ActionDraftCard, ActionDraftField, RealActionType } from '@/lib/ai/types';

export interface ActionMetadata {
  label: string;
  riskLevel: 'L1' | 'L2';
  targetTable: string;
  impactNotice: string;
  jumpHref: string;
  jumpLabel: string;
  fields: ActionDraftField[];
}

const SECTION_SELECT_OPTIONS = [
  { value: 'sec1', label: '一工区 (K0~K24.5)' },
  { value: 'sec2', label: '二工区 (K24.5~K48.2)' },
  { value: 'sec3', label: '三工区 (K48.2~K72.8)' },
  { value: 'sec4', label: '四工区 (K72.8~K96.0)' },
  { value: 'sec5', label: '五工区 (K96.0~K121.4)' },
  { value: 'sec6', label: '六工区 (K121.4~K146.8)' },
];

export const ACTION_METADATA: Record<RealActionType, ActionMetadata> = {
  create_safety_hazard: {
    label: '新建安全隐患整改单',
    riskLevel: 'L1',
    targetTable: 'safety_hazards',
    impactNotice: '确认后将在「4.安全管理 → 隐患台账」真实新建一条 AI 智能体派发的安全隐患单并同步记录审计日志。',
    jumpHref: '/safety/ledger',
    jumpLabel: '前往安全隐患台账查验',
    fields: [
      { key: 'sectionId', label: '所属工区', type: 'select', required: true, options: SECTION_SELECT_OPTIONS },
      { key: 'location', label: '点位 / 桩号', type: 'text', required: true, placeholder: '如 K34+280 桥梁示例A' },
      {
        key: 'category',
        label: '隐患分类',
        type: 'select',
        options: [
          { value: '高处作业', label: '高处作业' },
          { value: '防汛排水', label: '防汛排水' },
          { value: '临边防护', label: '临边防护' },
          { value: '临时用电', label: '临时用电' },
          { value: '机械吊装', label: '机械吊装' },
        ],
      },
      {
        key: 'level',
        label: '隐患级别',
        type: 'select',
        options: [
          { value: '一般隐患', label: '一般隐患' },
          { value: '重大隐患', label: '重大隐患' },
        ],
      },
      { key: 'description', label: '隐患描述', type: 'textarea', required: true },
      { key: 'req', label: '整改要求', type: 'text', placeholder: '明确整改措施与验收标准' },
      { key: 'owner', label: '责任人', type: 'text', placeholder: '如 张建国（二工区总工）' },
      { key: 'dueDate', label: '整改期限', type: 'text', placeholder: 'YYYY-MM-DD' },
    ],
  },
  dispatch_quality_issue: {
    label: '发起质量预警复检单',
    riskLevel: 'L1',
    targetTable: 'quality_issues',
    impactNotice: '确认后将在「3.质量管理 → 质量预警」真实新增质量预警整改单，进入复检销项闭环。',
    jumpHref: '/quality/issues',
    jumpLabel: '前往质量预警台账查验',
    fields: [
      { key: 'sectionId', label: '所属工区', type: 'select', required: true, options: SECTION_SELECT_OPTIONS },
      {
        key: 'issueType',
        label: '预警类别',
        type: 'select',
        options: [
          { value: '梁场质量', label: '梁场质量' },
          { value: '拌合质量', label: '拌合质量' },
          { value: '试验检测', label: '试验检测' },
          { value: '路面摊铺', label: '路面摊铺' },
        ],
      },
      { key: 'title', label: '预警标题', type: 'text', required: true },
      { key: 'description', label: '异常描述', type: 'textarea', required: true },
      { key: 'measure', label: '处置与复检措施', type: 'text' },
      { key: 'deadline', label: '复检截止日期', type: 'text', placeholder: 'YYYY-MM-DD' },
    ],
  },
  create_env_inspection: {
    label: '派发环境气象核查整改单',
    riskLevel: 'L1',
    targetTable: 'env_inspection_issues',
    impactNotice: '确认后将在「18.环境监测 → 核查整改」真实新建环保/气象现场核查单并写入处置时间轴。',
    jumpHref: '/environment/inspection',
    jumpLabel: '前往环境核查整改台账',
    fields: [
      { key: 'sectionId', label: '所属工区', type: 'select', required: true, options: SECTION_SELECT_OPTIONS },
      { key: 'title', label: '核查事项标题', type: 'text', required: true },
      { key: 'facilityName', label: '关联点位 / 结构物', type: 'text', required: true },
      { key: 'stake', label: '桩号', type: 'text', placeholder: '如 K32+450' },
      { key: 'findingDesc', label: '核查要点 / 异常情况', type: 'textarea', required: true },
      { key: 'rectifyRequire', label: '整改措施要求', type: 'text' },
      { key: 'deadline', label: '限期反馈时间', type: 'text', placeholder: '如 12-03 18:00' },
    ],
  },
  push_todo_task: {
    label: '推送重点督办待办',
    riskLevel: 'L1',
    targetTable: 'focus_items',
    impactNotice: '确认后将向综合首页「重点关注」台账真实新增督办事项并记录审计日志。',
    jumpHref: '/home/overview',
    jumpLabel: '前往首页重点关注查验',
    fields: [
      { key: 'title', label: '督办事项标题', type: 'text', required: true },
      { key: 'sectionName', label: '责任工区', type: 'text', required: true },
      {
        key: 'category',
        label: '台账分类',
        type: 'select',
        options: [
          { value: 'issues', label: '待协同问题' },
          { value: 'nodes', label: '本月关键节点' },
          { value: 'collab', label: '跨工区协同事项' },
        ],
      },
      { key: 'dueDate', label: '截止日期', type: 'text', placeholder: 'YYYY-MM-DD' },
    ],
  },
  draft_vms_publish: {
    label: '情报板（VMS）发布单闭环',
    riskLevel: 'L1',
    targetTable: 'publish_orders / publish_boards',
    impactNotice:
      '默认生成「待审核」情报板发布单（L1）；若勾选「授权立即下发至现场板面」（L2），将在事务内同步刷新沿线 LED 情报板显示并生成回执。',
    jumpHref: '/publish/review',
    jumpLabel: '前往信息发布审核台账',
    fields: [
      { key: 'boardId', label: '目标情报板编号', type: 'text', required: true, placeholder: '如 VMS-BT-A01' },
      { key: 'sectionId', label: '所属工区', type: 'select', options: SECTION_SELECT_OPTIONS },
      { key: 'title', label: '发布单标题', type: 'text', required: true },
      { key: 'line1', label: 'LED 第一行显示', type: 'text', required: true },
      { key: 'line2', label: 'LED 第二行显示', type: 'text', required: true },
      { key: 'publishImmediately', label: '授权立即下发并刷新现场板面（L2 高危）', type: 'checkbox' },
    ],
  },
  dispatch_uav_task: {
    label: '派发无人机专项巡检任务',
    riskLevel: 'L2',
    targetTable: 'uav_tasks / uav_fleet / uav_live_events',
    impactNotice:
      '高危设备调度（L2）：确认后将在「9.无人机巡检」真实创建执行中巡检任务、切换飞行器状态为「执行中」并写入实时遥控事件流。',
    jumpHref: '/safety/uav-tasks',
    jumpLabel: '前往无人机巡检任务台账',
    fields: [
      { key: 'uavId', label: '飞行器编号', type: 'text', required: true, placeholder: '如 UAV-A01' },
      { key: 'sectionId', label: '巡检工区', type: 'select', required: true, options: SECTION_SELECT_OPTIONS },
      { key: 'taskName', label: '任务名称', type: 'text', required: true },
      { key: 'target', label: '巡检目标 / 桩号', type: 'text', required: true },
      {
        key: 'scene',
        label: '巡检场景',
        type: 'select',
        options: [
          { value: '桥梁专项', label: '桥梁专项' },
          { value: '施工保通', label: '施工保通' },
          { value: '料场巡检', label: '料场巡检' },
          { value: '路基边坡', label: '路基边坡' },
        ],
      },
      { key: 'routeCode', label: '航线编码', type: 'text', placeholder: '如 HX-QL-A01' },
    ],
  },
  propose_speed_strategy: {
    label: '智慧提速区段限速策略调整',
    riskLevel: 'L2',
    targetTable: 'speed_strategies',
    impactNotice:
      '高危交通管控（L2）：确认后将更新指定试点区段分车道建议限速与审核状态，并写入策略审核留痕；勾选立即生效则同步更新已发布限速。',
    jumpHref: '/speed/strategy',
    jumpLabel: '前往智慧提速策略台账',
    fields: [
      {
        key: 'segId',
        label: '试点区段',
        type: 'select',
        required: true,
        options: [
          { value: 'QD-01', label: 'QD-01（二工区示范段）' },
          { value: 'QD-02', label: 'QD-02（三工区示范段）' },
          { value: 'QD-03', label: 'QD-03（四工区示范段）' },
          { value: 'QD-04', label: 'QD-04（六工区示范段）' },
        ],
      },
      { key: 'innerLimitKmh', label: '内侧车道限速 (km/h)', type: 'number', required: true },
      { key: 'outerLimitKmh', label: '外侧车道限速 (km/h)', type: 'number', required: true },
      { key: 'reason', label: '调速触发说明', type: 'text', required: true },
      { key: 'publishImmediately', label: '同时审批通过并发布生效', type: 'checkbox' },
    ],
  },
  trigger_camera_capture: {
    label: '监控球机联动抓拍取证',
    riskLevel: 'L2',
    targetTable: 'video_evidence_captures',
    impactNotice:
      '高危设备联动（L2）：确认后将校验摄像机台账并向「10.视频监控」真实写入一条AI联动抓拍取证记录及审计日志。',
    jumpHref: '/safety/video-directory',
    jumpLabel: '前往视频监控设备目录',
    fields: [
      { key: 'cameraId', label: '摄像机编号', type: 'text', required: true, placeholder: '如 CAM-YD-A01' },
      { key: 'clipLabel', label: '取证点位与画面标签', type: 'text', required: true },
      { key: 'note', label: '联动取证说明', type: 'textarea', required: true },
    ],
  },
};

export function buildActionDraftCard(params: {
  actionType: RealActionType;
  summary: string;
  defaultValues: Record<string, string | number | boolean>;
  runId?: string;
  patrolReportId?: string;
  patrolSuggestionId?: string;
  riskOverride?: 'L1' | 'L2';
}): ActionDraftCard {
  const meta = ACTION_METADATA[params.actionType];
  const publishNow = Boolean(params.defaultValues.publishImmediately);
  const riskLevel: 'L1' | 'L2' =
    params.riskOverride ??
    (params.actionType === 'draft_vms_publish' && publishNow ? 'L2' : meta.riskLevel);

  return {
    cardType: 'action_draft',
    draftId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    runId: params.runId,
    patrolReportId: params.patrolReportId,
    patrolSuggestionId: params.patrolSuggestionId,
    actionType: params.actionType,
    actionLabel: meta.label,
    riskLevel,
    targetTable: meta.targetTable,
    summary: params.summary,
    impactNotice: meta.impactNotice,
    fields: meta.fields,
    defaultValues: params.defaultValues,
    jumpHref: meta.jumpHref,
    jumpLabel: meta.jumpLabel,
  };
}
