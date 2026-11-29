import type {
  LosQueueSeriesPoint,
  MonitorPointDetail,
  MonitorSpeedPoint,
  MonitorWeatherInfo,
  PatrolPhotoTab,
  PatrolTimelineStep,
  SpeedConstraintCheck,
  SpeedDeviceFeedback,
  SpeedStrategySegment,
  TrafficCompareMetric,
  TrafficDirection,
  TrafficSchemeZoneItem,
} from '@/db/schema/domains/m17';

export type TrafficSubPageId =
  | 'scheme'
  | 'monitor'
  | 'los'
  | 'speed'
  | 'patrol'
  | 'feedback';

export const TRAFFIC_DIRECTION_OPTIONS: readonly TrafficDirection[] = [
  '北安方向',
  '明水方向',
];

export interface TrafficSchemeDTO {
  id: string;
  code: string;
  version: string;
  sectionId: string;
  sectionName: string;
  direction: TrafficDirection;
  stageLabel: string;
  stageFullName: string;
  scopeKm: number;
  openLanes: number;
  totalLanes: number;
  bottleneckStake: string;
  stakeRange: string;
  closureType: string;
  trafficArrangement: string;
  effectiveTime: string;
  effectiveShort: string;
  approvalStatus: string;
  executionStatus: string;
  restoreCondition: string;
  sceneImageUrl: string;
  sceneCaption: string;
  zoneStakes: TrafficSchemeZoneItem[];
  sortOrder: number;
  updatedAt: string;
}

export interface TrafficMonitorDTO {
  id: string;
  sectionId: string;
  sectionName: string;
  direction: TrafficDirection;
  monitorRange: string;
  captureTime: string;
  stageTitle: string;
  stakeRange: string;
  closureLabel: string;
  points: MonitorPointDetail[];
  speedSeries: MonitorSpeedPoint[];
  weather: MonitorWeatherInfo;
  sortOrder: number;
  updatedAt: string;
}

export interface TrafficLosDTO {
  id: string;
  sectionId: string;
  sectionName: string;
  direction: TrafficDirection;
  locationLabel: string;
  periodMinutes: number;
  recordTime: string;
  recordDate: string;
  losLevel: string;
  trendLabel: string;
  speedKmh: number;
  upstreamSpeedKmh: number;
  downstreamSpeedKmh: number;
  volumeVph: number;
  queueLengthM: number;
  capacityLengthM: number;
  peakQueueM: number;
  peakTime: string;
  forecast15mM: number;
  summaryText: string;
  passCondition: string;
  adviceText: string;
  queueSeries: LosQueueSeriesPoint[];
  sortOrder: number;
  updatedAt: string;
}

export interface TrafficStrategyDTO {
  id: string;
  sectionId: string;
  sectionName: string;
  direction: TrafficDirection;
  schemeCode: string;
  stageLabel: string;
  stakeRange: string;
  publishedAt: string;
  channelName: string;
  approvalStatus: string;
  evalScope: string;
  beforeWindow: string;
  afterWindow: string;
  queueReductionM: number;
  segments: SpeedStrategySegment[];
  constraints: SpeedConstraintCheck[];
  devices: SpeedDeviceFeedback[];
  evaluationMetrics: TrafficCompareMetric[];
  evaluationSummary: string;
  sortOrder: number;
  updatedAt: string;
}

export interface TrafficPatrolDTO {
  id: string;
  sectionId: string;
  sectionName: string;
  direction: TrafficDirection;
  patrolDate: string;
  title: string;
  status: string;
  stake: string;
  zoneName: string;
  sourceType: string;
  reportedAt: string;
  responsibleUnit: string;
  schemeCode: string;
  deadline: string;
  cameraLabel: string;
  findingDesc: string;
  reviewResult: string;
  photos: PatrolPhotoTab[];
  timeline: PatrolTimelineStep[];
  sortOrder: number;
  updatedAt: string;
}
