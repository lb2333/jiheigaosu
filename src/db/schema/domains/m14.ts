import {
  pgTable,
  text,
  integer,
  boolean,
  doublePrecision,
  jsonb,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { workSections } from '../core';

export type EpochSeriesMap = {
  '2024': number;
  '2025': number;
  '2026': number;
};

export type EpochNotesMap = {
  '2024': string;
  '2025': string;
  '2026': string;
};

export type BlacksoilPoint2D = [number, number];

export type BlacksoilComplianceStatus = '已达标' | '待核验' | '整改中';

export type BlacksoilMeasureItem = {
  measure: string;
  planAmount: number;
  doneAmount: number;
  unit: string;
};

export type BlacksoilIssueKind = 'confirmed' | 'clue';
export type BlacksoilIssueStatus = '待核查' | '待整改' | '整改中' | '待复核' | '已销项';

export type BlacksoilEvidenceItem = {
  stage: string;
  docCode: string;
  uploader: string;
  capturedAt: string;
  actionLabel: string;
  imageUrl?: string;
  summary?: string;
};

export type BlacksoilTimelineStep = {
  title: string;
  time: string;
  actor: string;
  note: string;
  done: boolean;
};

/**
 * 黑土地保护监测地块台账（HT-01 ~ HT-08 二工区 + 其余工区地块）
 */
export const blacksoilParcels = pgTable(
  'blacksoil_parcels',
  {
    id: text('id').primaryKey(), // 'HT-01' ~ 'HT-13'
    name: text('name').notNull(),
    sectionId: text('section_id')
      .notNull()
      .references(() => workSections.id, { onDelete: 'cascade' }),
    sectionName: text('section_name').notNull(),
    scope: text('scope').notNull().default('沿线演示区'),
    stake: text('stake').notNull(),
    landType: text('land_type').notNull(),
    protectionLayer: text('protection_layer').notNull().default('黑土地保护范围'),
    grade: text('grade').notNull(),
    areaHa: doublePrecision('area_ha').notNull(),
    intersectAreaHa: doublePrecision('intersect_area_ha').notNull().default(0),
    relation: text('relation').notNull(),
    responsibleUnit: text('responsible_unit').notNull().default('二工区施工单位'),
    dataSource: text('data_source').notNull().default('二工区表土作业台账'),
    relatedDocs: jsonb('related_docs')
      .$type<string[]>()
      .notNull()
      .default(['用地范围图', '表土保护方案']),
    measureProgress: jsonb('measure_progress')
      .$type<BlacksoilMeasureItem[]>()
      .notNull()
      .default([]),
    topsoilStatus: text('topsoil_status').notNull(),
    topsoilThicknessCm: integer('topsoil_thickness_cm').notNull().default(35),
    topsoilCompliant: boolean('topsoil_compliant').notNull().default(true),
    complianceStatus: text('compliance_status')
      .$type<BlacksoilComplianceStatus>()
      .notNull()
      .default('已达标'),
    reviewNote: text('review_note').notNull().default(''),
    reviewedBy: text('reviewed_by').notNull().default(''),
    reviewedAt: text('reviewed_at').notNull().default(''),
    stripVol: text('strip_vol').notNull(),
    backfillPlan: text('backfill_plan').notNull(),
    ndviSeries: jsonb('ndvi_series').$type<EpochSeriesMap>().notNull(),
    moistureSeries: jsonb('moisture_series').$type<EpochSeriesMap>().notNull(),
    epochNotes: jsonb('epoch_notes').$type<EpochNotesMap>().notNull(),
    polygonPoints: jsonb('polygon_points').$type<BlacksoilPoint2D[]>().notNull(),
    intersectPolygon: jsonb('intersect_polygon').$type<BlacksoilPoint2D[]>().notNull().default([]),
    centerPoint: jsonb('center_point').$type<BlacksoilPoint2D>().notNull(),
    labelOffset: jsonb('label_offset').$type<BlacksoilPoint2D>().notNull(),
    focusZoom: doublePrecision('focus_zoom').notNull().default(1.5),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('m14_parcel_sec_sort_idx').on(t.sectionId, t.sortOrder),
    index('m14_parcel_status_idx').on(t.complianceStatus),
  ]
);

/**
 * 黑土地保护核查线索与问题整改台账
 */
export const blacksoilIssues = pgTable(
  'blacksoil_issues',
  {
    id: text('id').primaryKey(), // 'HT-ZG-026' / 'HT-XS-001'
    kind: text('kind').$type<BlacksoilIssueKind>().notNull().default('confirmed'),
    parcelId: text('parcel_id')
      .notNull()
      .references(() => blacksoilParcels.id, { onDelete: 'cascade' }),
    sectionId: text('section_id')
      .notNull()
      .references(() => workSections.id, { onDelete: 'cascade' }),
    sectionName: text('section_name').notNull(),
    locationLabel: text('location_label').notNull(),
    title: text('title').notNull(),
    responsibleUnit: text('responsible_unit').notNull(),
    status: text('status').$type<BlacksoilIssueStatus>().notNull().default('待整改'),
    isOverdue: boolean('is_overdue').notNull().default(false),
    handleTag: text('handle_tag').notNull().default('已派发'),
    statMonth: text('stat_month').notNull().default('2026-11'),
    latestDate: text('latest_date').notNull(),
    deadline: text('deadline').notNull(),
    reviewDate: text('review_date').notNull().default(''),
    reviewCode: text('review_code').notNull().default(''),
    reviewOpinion: text('review_opinion').notNull().default(''),
    beforePhotoUrl: text('before_photo_url').notNull().default('/assets/m14_pile_before.png'),
    beforePhotoCaption: text('before_photo_caption').notNull().default('堆体右侧裸露'),
    beforePhotoTime: text('before_photo_time').notNull().default('2026-11-21 09:12'),
    afterPhotoUrl: text('after_photo_url').notNull().default('/assets/m14_pile_after.png'),
    afterPhotoCaption: text('after_photo_caption').notNull().default('补齐覆盖并压实边缘'),
    afterPhotoTime: text('after_photo_time').notNull().default('2026-11-23 15:20'),
    evidences: jsonb('evidences').$type<BlacksoilEvidenceItem[]>().notNull().default([]),
    timeline: jsonb('timeline').$type<BlacksoilTimelineStep[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('m14_issue_sec_kind_idx').on(t.sectionId, t.kind, t.sortOrder),
    index('m14_issue_parcel_idx').on(t.parcelId),
    index('m14_issue_status_idx').on(t.status),
  ]
);
