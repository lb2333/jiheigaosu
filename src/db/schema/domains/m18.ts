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

export type EnvDeviceType = '气象站' | '雨量站';
export type EnvStationStatus = '在线' | '超限' | '离线';

export type EnvRain6hPoint = {
  time: string;
  rainMm: number;
};

/**
 * 18-1 沿线环境监测测点表
 */
export const envMonitoringStations = pgTable(
  'env_monitoring_stations',
  {
    id: text('id').primaryKey(), // 'ENV-ST-01' ~ 'ENV-ST-05'
    name: text('name').notNull(), // '桥梁雨量站'
    deviceType: text('device_type').$type<EnvDeviceType>().notNull(),
    sectionId: text('section_id')
      .notNull()
      .references(() => workSections.id, { onDelete: 'cascade' }),
    sectionName: text('section_name').notNull(),
    facilityName: text('facility_name').notNull(), // '桥梁示例A'
    stake: text('stake').notNull(), // 'K32+450'
    sensorKind: text('sensor_kind').notNull(), // '雨量计' | '气象六要素'
    status: text('status').$type<EnvStationStatus>().notNull().default('在线'),
    lon: doublePrecision('lon').notNull(),
    lat: doublePrecision('lat').notNull(),
    alt: doublePrecision('alt').notNull().default(240),
    mapX: doublePrecision('map_x').notNull().default(50), // 0~100 SVG map %
    mapY: doublePrecision('map_y').notNull().default(50),
    hourRainMm: doublePrecision('hour_rain_mm'),
    dayRainMm: doublePrecision('day_rain_mm'),
    thresholdMmH: doublePrecision('threshold_mm_h').notNull().default(25),
    tempC: doublePrecision('temp_c'),
    humidityPct: integer('humidity_pct'),
    pressureHpa: integer('pressure_hpa'),
    windDir: text('wind_dir').notNull().default('东北'),
    windSpeedMs: doublePrecision('wind_speed_ms'),
    rain6hSeries: jsonb('rain_6h_series').$type<EnvRain6hPoint[]>().notNull().default([]),
    reportedAt: text('reported_at').notNull().default('2026-11-25 14:00'),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('m18_station_sec_sort_idx').on(t.sectionId, t.sortOrder)]
);

export type EnvWarningStatus = '生效中' | '已解除';

export type EnvTimelineStep = {
  time: string;
  title: string;
  actor: string;
  note: string;
  tone?: 'info' | 'warn' | 'ok';
};

/**
 * 18-2 灾害天气预警表
 */
export const envWeatherWarnings = pgTable(
  'env_weather_warnings',
  {
    id: text('id').primaryKey(), // 'ENV-20261125-001'
    title: text('title').notNull(), // '强降雨超限提醒'
    levelLabel: text('level_label').notNull(), // '提醒生效中' | '蓝色预警' | '已解除'
    sourceType: text('source_type').notNull(), // '项目阈值监测' | '气象部门 接口演示'
    stationId: text('station_id').notNull().default(''),
    stationName: text('station_name').notNull().default(''),
    sectionIds: jsonb('section_ids').$type<string[]>().notNull().default([]),
    sectionLabel: text('section_label').notNull(), // '二工区' | '五、六工区'
    facilityLabel: text('facility_label').notNull(), // '桥梁示例A'
    stake: text('stake').notNull().default(''),
    validPeriod: text('valid_period').notNull(), // '14:00 起 · 持续监测'
    publishedAt: text('published_at').notNull(), // '14:00'
    statDate: text('stat_date').notNull().default('2026-11-25'),
    status: text('status').$type<EnvWarningStatus>().notNull().default('生效中'),
    triggerLabel: text('trigger_label').notNull(), // '触发时近1小时降雨'
    triggerVal: text('trigger_val').notNull(), // '26.0 mm'
    thresholdLabel: text('threshold_label').notNull(), // '项目演示阈值'
    thresholdVal: text('threshold_val').notNull(), // '25 mm / 1h'
    extraLabel: text('extra_label').notNull(), // '当日累计降雨'
    extraVal: text('extra_val').notNull(), // '42.6 mm'
    linkedInspectionId: text('linked_inspection_id').notNull().default(''),
    clearanceNote: text('clearance_note').notNull().default('尚未解除'),
    timeline: jsonb('timeline').$type<EnvTimelineStep[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('m18_warn_status_sort_idx').on(t.status, t.sortOrder)]
);

export type EnvInspectionStatus = '待核查' | '核查中' | '待复查' | '已归档';

/**
 * 18-3 环境核查整改台账表
 */
export const envInspectionIssues = pgTable(
  'env_inspection_issues',
  {
    id: text('id').primaryKey(), // 'HC-20261125-001'
    title: text('title').notNull(), // '桥梁示例A桥头积水核查'
    sectionId: text('section_id')
      .notNull()
      .references(() => workSections.id, { onDelete: 'cascade' }),
    sectionName: text('section_name').notNull(),
    stationName: text('station_name').notNull(),
    facilityName: text('facility_name').notNull(),
    stake: text('stake').notNull(),
    sourceSummary: text('source_summary').notNull(), // '降雨实测超限'
    status: text('status').$type<EnvInspectionStatus>().notNull().default('待核查'),
    checkDate: text('check_date').notNull().default('2026-11-25'),
    updatedShort: text('updated_short').notNull(), // '14:24 更新'
    metricVal: text('metric_val').notNull(), // '26.0 mm'
    thresholdVal: text('threshold_val').notNull(), // '25 mm / 1h'
    dayTotalVal: text('day_total_val').notNull(), // '42.6 mm'
    triggerTime: text('trigger_time').notNull(), // '14:00'
    findingDesc: text('finding_desc').notNull(),
    rectifyRequire: text('rectify_require').notNull(),
    responsibleUnit: text('responsible_unit').notNull(),
    deadline: text('deadline').notNull(), // '11-25 15:00'
    beforePhotoUrl: text('before_photo_url').notNull().default('/assets/m18_drain_before.png'),
    beforePhotoCaption: text('before_photo_caption').notNull().default('排水口堵塞伴积水'),
    beforePhotoMeta: text('before_photo_meta').notNull().default('11-25 14:16 · K32+450'),
    beforePhotoUploader: text('before_photo_uploader').notNull().default('来源：现场核查 上传人：巡查员A'),
    afterPhotoUrl: text('after_photo_url').notNull().default('/assets/m18_drain_after.png'),
    afterPhotoCaption: text('after_photo_caption').notNull().default('堵塞物已清理'),
    afterPhotoMeta: text('after_photo_meta').notNull().default('11-25 14:24 · K32+450'),
    afterPhotoUploader: text('after_photo_uploader').notNull().default('来源：整改反馈 上传人：施工员B'),
    warningId: text('warning_id').notNull().default(''),
    safetyHazardId: text('safety_hazard_id').notNull().default(''),
    timeline: jsonb('timeline').$type<EnvTimelineStep[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('m18_insp_sec_status_idx').on(t.sectionId, t.status, t.sortOrder)]
);

/**
 * 18-4 沿线天气过程记录与天气汇报单表
 */
export const envWeatherReports = pgTable(
  'env_weather_reports',
  {
    id: text('id').primaryKey(), // WTR-20261125-01
    reportDate: text('report_date').notNull(), // 2026-11-25
    periodLabel: text('period_label').notNull(), // 14:00 加密过程汇报
    sectionScope: text('section_scope').notNull(), // 二工区 / 全线
    tempRangeC: text('temp_range_c').notNull(), // -2.4 ~ +1.8 ℃
    rainfallMm: doublePrecision('rainfall_mm').notNull().default(0),
    visibilityKm: doublePrecision('visibility_km').notNull().default(10),
    windLevel: text('wind_level').notNull(), // 东北风 4 级
    weatherSummary: text('weather_summary').notNull(),
    trafficLinkTip: text('traffic_link_tip').notNull().default(''),
    progressLinkTip: text('progress_link_tip').notNull().default(''),
    reporter: text('reporter').notNull(),
    status: text('status').$type<'已发布' | '过程跟踪中'>().notNull().default('已发布'),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('m18_wtr_date_sort_idx').on(t.reportDate, t.sortOrder)]
);
