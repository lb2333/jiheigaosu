import {
  pgTable,
  text,
  integer,
  doublePrecision,
  jsonb,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { workSections } from '../core';

export type TrafficDirection = '北安方向' | '明水方向';

export type TrafficSchemeZoneItem = {
  key: 'preview' | 'transition' | 'workzone' | 'recovery';
  label: string;
  stake: string;
};

/**
 * 17-1 保通方案与导改版本表
 */
export const trafficDiversionSchemes = pgTable(
  'traffic_diversion_schemes',
  {
    id: text('id').primaryKey(), // 'BT-02-03-V3.2'
    code: text('code').notNull(), // 'BT-02-03'
    version: text('version').notNull(), // 'V3.2'
    sectionId: text('section_id')
      .notNull()
      .references(() => workSections.id, { onDelete: 'cascade' }),
    sectionName: text('section_name').notNull(),
    direction: text('direction').$type<TrafficDirection>().notNull().default('北安方向'),
    stageLabel: text('stage_label').notNull(), // '第二阶段'
    stageFullName: text('stage_full_name').notNull(), // '第二阶段主线拼宽'
    scopeKm: doublePrecision('scope_km').notNull().default(1.8),
    openLanes: integer('open_lanes').notNull().default(1),
    totalLanes: integer('total_lanes').notNull().default(2),
    bottleneckStake: text('bottleneck_stake').notNull(), // 'K133+200'
    stakeRange: text('stake_range').notNull(), // 'K132+400—K134+200'
    closureType: text('closure_type').notNull(), // '右侧行车道封闭' | '硬路肩封闭'
    trafficArrangement: text('traffic_arrangement').notNull(), // '左侧超车道通行'
    effectiveTime: text('effective_time').notNull(), // '2026-11-25 08:00'
    effectiveShort: text('effective_short').notNull(), // '11-25 08:00 起'
    approvalStatus: text('approval_status').notNull().default('已批准'),
    executionStatus: text('execution_status').notNull().default('已归档'), // '当前执行' | '已归档'
    restoreCondition: text('restore_condition').notNull(),
    sceneImageUrl: text('scene_image_url').notNull().default('/assets/m17_diversion_scene.png'),
    sceneCaption: text('scene_caption').notNull().default('主线拼宽·施工场景示意'),
    zoneStakes: jsonb('zone_stakes').$type<TrafficSchemeZoneItem[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('m17_scheme_sec_dir_idx').on(t.sectionId, t.direction, t.sortOrder)]
);

export type MonitorPointDetail = {
  id: string;
  roleLabel: string; // '上游断面' | '瓶颈断面' | '下游断面'
  stake: string;
  speedKmh: number;
  volumeVph: number;
  queueM: number;
  radarId: string;
  radarStatus: string;
  cameraId: string;
  cameraStatus: string;
  reportedAt: string;
  tone: 'cyan' | 'amber' | 'blue';
};

export type MonitorSpeedPoint = {
  time: string;
  upstream: number;
  bottleneck: number;
  downstream: number;
};

export type MonitorWeatherInfo = {
  stationCode: string;
  visibilityKm: number;
  rainfallMmH: number;
  windSpeedMs: number;
};

/**
 * 17-2 瓶颈运行监测表
 */
export const trafficBottleneckMonitors = pgTable(
  'traffic_bottleneck_monitors',
  {
    id: text('id').primaryKey(), // 'MON-sec2-NB-1000'
    sectionId: text('section_id')
      .notNull()
      .references(() => workSections.id, { onDelete: 'cascade' }),
    sectionName: text('section_name').notNull(),
    direction: text('direction').$type<TrafficDirection>().notNull().default('北安方向'),
    monitorRange: text('monitor_range').notNull().default('上游至下游'),
    captureTime: text('capture_time').notNull(), // '2026-11-25 10:00'
    stageTitle: text('stage_title').notNull(), // '二工区·第二阶段主线拼宽'
    stakeRange: text('stake_range').notNull(),
    closureLabel: text('closure_label').notNull(),
    points: jsonb('points').$type<MonitorPointDetail[]>().notNull().default([]),
    speedSeries: jsonb('speed_series').$type<MonitorSpeedPoint[]>().notNull().default([]),
    weather: jsonb('weather').$type<MonitorWeatherInfo>().notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('m17_mon_sec_dir_idx').on(t.sectionId, t.direction, t.sortOrder)]
);

export type LosQueueSeriesPoint = {
  time: string;
  queueM: number;
  isForecast?: boolean;
};

/**
 * 17-3 服务水平研判记录表
 */
export const trafficLosRecords = pgTable(
  'traffic_los_records',
  {
    id: text('id').primaryKey(), // 'LOS-sec2-1000'
    sectionId: text('section_id')
      .notNull()
      .references(() => workSections.id, { onDelete: 'cascade' }),
    sectionName: text('section_name').notNull(),
    direction: text('direction').$type<TrafficDirection>().notNull().default('北安方向'),
    locationLabel: text('location_label').notNull(), // 'K133+200 瓶颈'
    periodMinutes: integer('period_minutes').notNull().default(5),
    recordTime: text('record_time').notNull(), // '10:00'
    recordDate: text('record_date').notNull().default('11月25日'),
    losLevel: text('los_level').notNull(), // '畅通' | '拥挤' | '轻度拥堵' | '严重拥堵'
    trendLabel: text('trend_label').notNull(), // '较上一周期 维持'
    speedKmh: integer('speed_kmh').notNull(),
    upstreamSpeedKmh: integer('upstream_speed_kmh').notNull(),
    downstreamSpeedKmh: integer('downstream_speed_kmh').notNull(),
    volumeVph: integer('volume_vph').notNull(),
    queueLengthM: integer('queue_length_m').notNull(),
    capacityLengthM: integer('capacity_length_m').notNull().default(450),
    peakQueueM: integer('peak_queue_m').notNull(),
    peakTime: text('peak_time').notNull(),
    forecast15mM: integer('forecast_15m_m').notNull(),
    summaryText: text('summary_text').notNull(),
    passCondition: text('pass_condition').notNull(),
    adviceText: text('advice_text').notNull(),
    queueSeries: jsonb('queue_series').$type<LosQueueSeriesPoint[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('m17_los_sec_dir_idx').on(t.sectionId, t.direction, t.sortOrder)]
);

export type SpeedStrategySegment = {
  id: string;
  name: string;
  stakeRange: string;
  limitKmh: number;
  guidanceMode: string;
  receiptStatus: string;
};

export type SpeedConstraintCheck = {
  title: string;
  passed: boolean;
  detail: string;
};

export type SpeedDeviceFeedback = {
  deviceId: string;
  zoneName: string;
  stake: string;
  deviceType: string;
  commandKmh: number;
  readbackKmh: number | null;
  receivedAt: string;
  readbackAt: string;
  resultStatus: '已确认' | '待回读';
  boardMessage: string;
};

export type TrafficCompareMetric = {
  label: string;
  unit: string;
  beforeVal: number;
  afterVal: number;
  changeText: string;
  positive: boolean;
};

/**
 * 17-4 & 17-6 分段调速策略与执行反馈评估表
 */
export const trafficSpeedStrategies = pgTable(
  'traffic_speed_strategies',
  {
    id: text('id').primaryKey(), // 'ST-1125-03'
    sectionId: text('section_id')
      .notNull()
      .references(() => workSections.id, { onDelete: 'cascade' }),
    sectionName: text('section_name').notNull(),
    direction: text('direction').$type<TrafficDirection>().notNull().default('北安方向'),
    schemeCode: text('scheme_code').notNull(), // 'BT-02-03 V3.2'
    stageLabel: text('stage_label').notNull(), // '第二阶段主线拼宽'
    stakeRange: text('stake_range').notNull(), // 'K132+400—K134+200'
    publishedAt: text('published_at').notNull(), // '2026-11-25 09:45'
    channelName: text('channel_name').notNull().default('信息发布模块'),
    approvalStatus: text('approval_status').notNull().default('已批准'),
    evalScope: text('eval_scope').notNull().default('同向·相近流量'),
    beforeWindow: text('before_window').notNull().default('09:35-09:40'),
    afterWindow: text('after_window').notNull().default('09:55-10:00'),
    queueReductionM: integer('queue_reduction_m').notNull().default(140),
    segments: jsonb('segments').$type<SpeedStrategySegment[]>().notNull().default([]),
    constraints: jsonb('constraints').$type<SpeedConstraintCheck[]>().notNull().default([]),
    devices: jsonb('devices').$type<SpeedDeviceFeedback[]>().notNull().default([]),
    evaluationMetrics: jsonb('evaluation_metrics')
      .$type<TrafficCompareMetric[]>()
      .notNull()
      .default([]),
    evaluationSummary: text('evaluation_summary').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('m17_strat_sec_dir_idx').on(t.sectionId, t.direction, t.sortOrder)]
);

export type PatrolPhotoTab = {
  tabKey: 'finding' | 'disposal' | 'review';
  tabLabel: string;
  imageUrl: string;
  caption: string;
  timestamp: string;
  cameraTag: string;
};

export type PatrolTimelineStep = {
  time: string;
  title: string;
  actor: string;
  note: string;
  done: boolean;
};

/**
 * 17-5 保通巡查与处置事项表
 */
export const trafficPatrolIssues = pgTable(
  'traffic_patrol_issues',
  {
    id: text('id').primaryKey(), // 'XC-1125-007'
    sectionId: text('section_id')
      .notNull()
      .references(() => workSections.id, { onDelete: 'cascade' }),
    sectionName: text('section_name').notNull(),
    direction: text('direction').$type<TrafficDirection>().notNull().default('北安方向'),
    patrolDate: text('patrol_date').notNull().default('2026-11-25'),
    title: text('title').notNull(),
    status: text('status').notNull().default('待处置'), // '待处置' | '处置中' | '待复核' | '已办结'
    stake: text('stake').notNull(),
    zoneName: text('zone_name').notNull(),
    sourceType: text('source_type').notNull(), // '现场巡查' | '视频核查' | '运行监测' | '车辆巡查'
    reportedAt: text('reported_at').notNull(), // '09:12'
    responsibleUnit: text('responsible_unit').notNull(),
    schemeCode: text('scheme_code').notNull().default('BT-02-03 / V3.2'),
    deadline: text('deadline').notNull().default('11-25 10:00'),
    cameraLabel: text('camera_label').notNull().default('固定点位 CAM-02-07'),
    findingDesc: text('finding_desc').notNull(),
    reviewResult: text('review_result').notNull().default(''),
    photos: jsonb('photos').$type<PatrolPhotoTab[]>().notNull().default([]),
    timeline: jsonb('timeline').$type<PatrolTimelineStep[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('m17_patrol_sec_date_idx').on(t.sectionId, t.patrolDate, t.sortOrder)]
);
