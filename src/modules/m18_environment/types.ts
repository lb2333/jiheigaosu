import type {
  EnvDeviceType,
  EnvInspectionStatus,
  EnvRain6hPoint,
  EnvStationStatus,
  EnvTimelineStep,
  EnvWarningStatus,
} from '@/db/schema/domains/m18';

export interface EnvStationDTO {
  id: string;
  name: string;
  deviceType: EnvDeviceType;
  sectionId: string;
  sectionName: string;
  facilityName: string;
  stake: string;
  sensorKind: string;
  status: EnvStationStatus;
  lon: number;
  lat: number;
  alt: number;
  mapX: number;
  mapY: number;
  hourRainMm: number | null;
  dayRainMm: number | null;
  thresholdMmH: number;
  tempC: number | null;
  humidityPct: number | null;
  pressureHpa: number | null;
  windDir: string;
  windSpeedMs: number | null;
  rain6hSeries: EnvRain6hPoint[];
  reportedAt: string;
  sortOrder: number;
  updatedAt: string;
}

export interface EnvWarningDTO {
  id: string;
  title: string;
  levelLabel: string;
  sourceType: string;
  stationId: string;
  stationName: string;
  sectionIds: string[];
  sectionLabel: string;
  facilityLabel: string;
  stake: string;
  validPeriod: string;
  publishedAt: string;
  statDate: string;
  status: EnvWarningStatus;
  triggerLabel: string;
  triggerVal: string;
  thresholdLabel: string;
  thresholdVal: string;
  extraLabel: string;
  extraVal: string;
  linkedInspectionId: string;
  clearanceNote: string;
  timeline: EnvTimelineStep[];
  sortOrder: number;
  updatedAt: string;
}

export interface EnvInspectionDTO {
  id: string;
  title: string;
  sectionId: string;
  sectionName: string;
  stationName: string;
  facilityName: string;
  stake: string;
  sourceSummary: string;
  status: EnvInspectionStatus;
  checkDate: string;
  updatedShort: string;
  metricVal: string;
  thresholdVal: string;
  dayTotalVal: string;
  triggerTime: string;
  findingDesc: string;
  rectifyRequire: string;
  responsibleUnit: string;
  deadline: string;
  beforePhotoUrl: string;
  beforePhotoCaption: string;
  beforePhotoMeta: string;
  beforePhotoUploader: string;
  afterPhotoUrl: string;
  afterPhotoCaption: string;
  afterPhotoMeta: string;
  afterPhotoUploader: string;
  warningId: string;
  safetyHazardId: string;
  timeline: EnvTimelineStep[];
  sortOrder: number;
  updatedAt: string;
}

export interface EnvMonitorPayload {
  kpis: {
    onlineStations: number;
    totalStations: number;
    offlineStations: number;
    maxHourRainMm: number;
    maxHourRainStation: string;
    maxDayRainMm: number;
    maxDayRainStation: string;
    activeWarningCount: number;
    exceedStationName: string;
  };
  stations: EnvStationDTO[];
  allStations: EnvStationDTO[];
  sectionRainComparison: Array<{
    sectionId: string;
    sectionName: string;
    stationId: string | null;
    stationName: string | null;
    hourRainMm: number | null;
    status: string;
    note: string;
  }>;
  activeWarnings: EnvWarningDTO[];
}

export interface EnvWarningPayload {
  kpis: {
    activeTotal: number;
    thresholdCount: number;
    externalCount: number;
    affectedSectionCount: number;
  };
  warnings: EnvWarningDTO[];
  allWarnings: EnvWarningDTO[];
  sectionImpacts: Array<{
    sectionId: string;
    sectionName: string;
    status: 'normal' | 'threshold' | 'blue';
    levelLabel: string;
    summary: string;
    warningId: string | null;
  }>;
}

export interface EnvInspectionPayload {
  kpis: {
    total: number;
    pendingCheck: number;
    checking: number;
    pendingReview: number;
    archived: number;
  };
  issues: EnvInspectionDTO[];
}
