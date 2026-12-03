export type SpecialistId =
  | 'progress_material'
  | 'quality_beam'
  | 'safety_env'
  | 'device_traffic'
  | 'exhibition_3d';

export type RiskLevel = 'L0' | 'L1' | 'L2';

export type RealActionType =
  | 'create_safety_hazard'
  | 'dispatch_quality_issue'
  | 'create_env_inspection'
  | 'push_todo_task'
  | 'draft_vms_publish'
  | 'dispatch_uav_task'
  | 'propose_speed_strategy'
  | 'trigger_camera_capture';

export interface AiEvidence {
  sources: string[];
  queriedAt: string;
  period?: string;
  recordCount: number;
  coverage: 'connected' | 'partial' | 'unconnected';
  missingNote?: string;
}

export interface AgentPlanStep {
  stepNo: number;
  title: string;
  specialist: SpecialistId;
  specialistLabel: string;
  toolName?: string;
  riskLevel: RiskLevel;
  status: 'pending' | 'running' | 'awaiting_approval' | 'done' | 'denied' | 'failed';
  summary?: string;
  durationMs?: number;
}

export interface AgentPlanCard {
  cardType: 'agent_plan';
  runId: string;
  goal: string;
  engineMode: 'remote-llm' | 'local-playbook';
  primarySpecialist: SpecialistId;
  primarySpecialistLabel: string;
  specialists: Array<{ id: SpecialistId; label: string }>;
  memoryCount: number;
  pageContextLabel?: string;
  steps: AgentPlanStep[];
  _evidence?: AiEvidence;
}

export interface ActionDraftField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'number' | 'checkbox';
  required?: boolean;
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
}

export interface ActionDraftCard {
  cardType: 'action_draft';
  draftId: string;
  runId?: string;
  patrolReportId?: string;
  patrolSuggestionId?: string;
  actionType: RealActionType;
  actionLabel: string;
  riskLevel: 'L1' | 'L2';
  targetTable: string;
  summary: string;
  impactNotice: string;
  fields: ActionDraftField[];
  defaultValues: Record<string, string | number | boolean>;
  jumpHref: string;
  jumpLabel: string;
  _evidence?: AiEvidence;
}

export interface ActionExecutedCard {
  cardType: 'action_executed';
  status: 'executed' | 'denied';
  actionType: RealActionType;
  actionLabel: string;
  riskLevel: 'L1' | 'L2';
  recordId?: string;
  affectedTables: string[];
  operator?: string;
  executedAt: string;
  message: string;
  jumpHref: string;
  jumpLabel: string;
  _evidence: AiEvidence;
}

export interface KnowledgeCitationItem {
  chunkId: string;
  docId: string;
  docTitle: string;
  docCode: string;
  category: string;
  sectionRef: string;
  heading: string;
  excerpt: string;
  score: number;
}

export interface KnowledgeCitationCard {
  cardType: 'knowledge_citation';
  query: string;
  totalHits: number;
  summary: string;
  citations: KnowledgeCitationItem[];
  _evidence: AiEvidence;
}

export interface MemorySavedCard {
  cardType: 'memory_saved';
  memoryId: string;
  scope: 'user' | 'project';
  category: string;
  content: string;
  message: string;
}

export interface DomainDataCard {
  cardType: 'domain_data';
  domain: string;
  domainLabel: string;
  scopeLabel: string;
  summary: string;
  kpis: Array<{ label: string; value: string; tone?: 'ok' | 'warn' | 'info' | 'danger' }>;
  rows: Array<{
    id: string;
    title: string;
    meta: string;
    status: string;
    tone?: 'ok' | 'warn' | 'info' | 'danger';
  }>;
  jumpHref: string;
  jumpLabel: string;
  _evidence: AiEvidence;
}

export interface PanoramaDimension {
  key: 'progress' | 'quality' | 'safety' | 'measure' | 'material' | 'environment';
  label: string;
  status: string;
  tone: 'ok' | 'warn' | 'info' | 'danger';
  headline: string;
  detail: string;
  href: string;
}

export interface PanoramaCard {
  cardType: 'panorama';
  targetLabel: string;
  sectionId: string;
  sectionName: string;
  stake: string;
  summary: string;
  dimensions: PanoramaDimension[];
  cesiumTarget?: {
    targetType: 'overview' | 'section' | 'poi' | 'roamingStation';
    targetId: string;
    label: string;
  };
  _evidence: AiEvidence;
}

export interface SmartAlertItem {
  id: string;
  level: '高' | '中' | '低';
  domain: string;
  title: string;
  sectionName: string;
  owner: string;
  dueDate: string;
  reason: string;
  actionHref: string;
  actionLabel: string;
}

export interface SmartAlertsCard {
  cardType: 'smart_alerts';
  scopeLabel: string;
  totalCount: number;
  highCount: number;
  summary: string;
  items: SmartAlertItem[];
  _evidence: AiEvidence;
}

export interface SpecialAnalysisCard {
  cardType: 'special_analysis';
  topic: 'beam_yard' | 'quality' | 'progress' | 'material';
  topicTitle: string;
  scopeLabel: string;
  summary: string;
  metrics: Array<{
    label: string;
    value: string;
    pct?: number;
    status: 'ok' | 'warn' | 'danger';
  }>;
  highlights: string[];
  weaknesses: string[];
  rootCauses: string[];
  recommendations: string[];
  jumpHref: string;
  jumpLabel: string;
  _evidence: AiEvidence;
}

export interface ExhibitionSceneItem {
  sceneNo: number;
  title: string;
  sectionName: string;
  stake: string;
  narration: string;
  keyStats: string[];
  cesiumTarget: {
    targetType: 'overview' | 'section' | 'poi' | 'roamingStation';
    targetId: string;
    label: string;
  };
}

export interface ExhibitionTourCard {
  cardType: 'exhibition_tour';
  themeTitle: string;
  totalScenes: number;
  summary: string;
  scenes: ExhibitionSceneItem[];
  _evidence: AiEvidence;
}

export interface WorkflowGuideCard {
  cardType: 'workflow_guide';
  workflowType: 'hazard_rectify' | 'progress_report' | 'material_report' | 'quality_review';
  workflowTitle: string;
  summary: string;
  steps: Array<{
    step: number;
    title: string;
    desc: string;
  }>;
  pendingItems: Array<{
    id: string;
    title: string;
    sectionName: string;
    status: string;
    dueDate: string;
  }>;
  jumpHref: string;
  jumpLabel: string;
  canPushTodo: boolean;
  _evidence: AiEvidence;
}

export interface DeviceControlPendingPayload {
  cardType: 'device_control_pending';
  actionKind: 'device_control' | 'todo_push';
  deviceType?: 'uav_patrol' | 'vms_publish' | 'speed_limit' | 'camera_capture';
  targetId: string;
  targetName: string;
  sectionId?: string;
  sectionName?: string;
  commandSummary: string;
  parameters: Record<string, string | number | boolean>;
  impactNotice: string;
  todoDraft?: {
    title: string;
    sectionName: string;
    dueDate: string;
    category: 'nodes' | 'issues' | 'collab';
    statusTone: 'warn' | 'info';
  };
  _evidence: AiEvidence;
}

export interface DeviceControlResultCard {
  cardType: 'device_control';
  status: 'executed' | 'denied';
  deviceType: string;
  targetId: string;
  targetName: string;
  commandSummary: string;
  executedAt: string;
  operator?: string;
  recordId?: string;
  message: string;
  jumpHref: string;
  jumpLabel: string;
  _evidence: AiEvidence;
}

export interface TodoPushedCard {
  cardType: 'todo_pushed';
  status: 'executed' | 'denied';
  todoId?: number;
  title: string;
  sectionName: string;
  dueDate: string;
  message: string;
  jumpHref: string;
  jumpLabel: string;
  _evidence: AiEvidence;
}

export interface NavigationCard {
  cardType: 'navigation';
  clientAction?: 'navigateModule';
  href: string;
  moduleId: string;
  moduleName: string;
  subPageId: string;
  subPageName: string;
  label: string;
  reason?: string;
}

export interface CesiumFlyCard {
  cardType: 'cesium_fly';
  clientAction: 'flyCesium';
  targetType: 'overview' | 'section' | 'poi' | 'roamingStation';
  targetId: string;
  label: string;
  executed: boolean;
}

export type AiStructuredCard =
  | AgentPlanCard
  | ActionDraftCard
  | ActionExecutedCard
  | KnowledgeCitationCard
  | MemorySavedCard
  | DomainDataCard
  | PanoramaCard
  | SmartAlertsCard
  | SpecialAnalysisCard
  | ExhibitionTourCard
  | WorkflowGuideCard
  | DeviceControlPendingPayload
  | DeviceControlResultCard
  | TodoPushedCard
  | NavigationCard
  | CesiumFlyCard;
