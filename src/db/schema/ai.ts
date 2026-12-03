import {
  pgTable,
  text,
  boolean,
  integer,
  jsonb,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { user } from './auth';

export const aiThreads = pgTable(
  'ai_threads',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    scenario: text('scenario').notNull().default('analysis'), // exhibition | analysis | field | drawer
    title: text('title').notNull(),
    pinned: boolean('pinned').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('ai_threads_user_scenario_idx').on(t.userId, t.scenario, t.updatedAt)]
);

export const aiMessages = pgTable(
  'ai_messages',
  {
    id: text('id').primaryKey(),
    threadId: text('thread_id')
      .notNull()
      .references(() => aiThreads.id, { onDelete: 'cascade' }),
    role: text('role').notNull(), // user | assistant | system
    parts: jsonb('parts').$type<Array<Record<string, unknown>>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('ai_messages_thread_created_idx').on(t.threadId, t.createdAt)]
);

export interface StoredAgentPlanStep {
  stepNo: number;
  title: string;
  specialist: string;
  specialistLabel: string;
  toolName?: string;
  riskLevel: 'L0' | 'L1' | 'L2';
  status: 'pending' | 'running' | 'awaiting_approval' | 'done' | 'denied' | 'failed';
  summary?: string;
  durationMs?: number;
}

export interface StoredPageContext {
  pathname?: string;
  moduleId?: string;
  subPageId?: string;
  moduleName?: string;
  subPageName?: string;
  activeSectionId?: string | null;
  selectedEntity?: {
    type: string;
    id: string;
    label: string;
  } | null;
}

/**
 * 智能体执行实例表（每次对话任务规划与运行轨迹主记录）
 */
export const aiAgentRuns = pgTable(
  'ai_agent_runs',
  {
    id: text('id').primaryKey(),
    threadId: text('thread_id'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    userName: text('user_name').notNull().default(''),
    scenario: text('scenario').notNull().default('analysis'),
    engineMode: text('engine_mode').notNull().default('local-playbook'), // remote-llm | local-playbook
    modelId: text('model_id').notNull().default('local-db'),
    goal: text('goal').notNull(),
    status: text('status').notNull().default('running'), // planning | running | awaiting_approval | completed | failed | cancelled
    planSteps: jsonb('plan_steps').$type<StoredAgentPlanStep[]>().notNull().default([]),
    specialists: jsonb('specialists').$type<string[]>().notNull().default([]),
    pageContext: jsonb('page_context').$type<StoredPageContext | null>(),
    durationMs: integer('duration_ms').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [
    index('ai_agent_runs_user_started_idx').on(t.userId, t.startedAt),
    index('ai_agent_runs_status_idx').on(t.status, t.startedAt),
  ]
);

/**
 * 智能体步骤执行明细表（工具调用、专家委派、风险级别、审批状态与耗时）
 */
export const aiAgentRunSteps = pgTable(
  'ai_agent_run_steps',
  {
    id: text('id').primaryKey(),
    runId: text('run_id')
      .notNull()
      .references(() => aiAgentRuns.id, { onDelete: 'cascade' }),
    stepNo: integer('step_no').notNull(),
    specialist: text('specialist').notNull(),
    title: text('title').notNull(),
    toolName: text('tool_name').notNull(),
    riskLevel: text('risk_level').notNull().default('L0'), // L0 | L1 | L2
    status: text('status').notNull().default('done'), // pending | running | awaiting_approval | done | denied | failed
    inputSummary: jsonb('input_summary').$type<Record<string, unknown>>().notNull().default({}),
    outputSummary: jsonb('output_summary').$type<Record<string, unknown>>().notNull().default({}),
    durationMs: integer('duration_ms').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('ai_agent_run_steps_run_idx').on(t.runId, t.stepNo)]
);

export interface PatrolFindingItem {
  id: string;
  level: '高' | '中' | '低';
  domain: string;
  sectionId: string;
  sectionName: string;
  title: string;
  detail: string;
  href: string;
  sourceTable: string;
}

export interface PatrolSuggestedAction {
  id: string;
  title: string;
  reason: string;
  riskLevel: 'L1' | 'L2';
  actionType:
    | 'create_safety_hazard'
    | 'dispatch_quality_issue'
    | 'create_env_inspection'
    | 'push_todo_task'
    | 'draft_vms_publish'
    | 'dispatch_uav_task'
    | 'propose_speed_strategy'
    | 'trigger_camera_capture';
  params: Record<string, string | number | boolean>;
  adopted?: boolean;
  adoptedRecordId?: string;
}

/**
 * 主动巡检简报表（定时/一键全线体检、健康评分与可执行闭环建议队列）
 */
export const aiPatrolReports = pgTable(
  'ai_patrol_reports',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    triggerType: text('trigger_type').notNull().default('manual'), // manual | scheduled | threshold
    scopeSectionId: text('scope_section_id').notNull().default('all'),
    healthScore: integer('health_score').notNull().default(85),
    summary: text('summary').notNull(),
    findings: jsonb('findings').$type<PatrolFindingItem[]>().notNull().default([]),
    suggestedActions: jsonb('suggested_actions').$type<PatrolSuggestedAction[]>().notNull().default([]),
    unread: boolean('unread').notNull().default(true),
    createdBy: text('created_by').notNull().default('系统主动巡检引擎'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('ai_patrol_reports_created_idx').on(t.createdAt, t.unread)]
);

/**
 * 跨会话长期记忆表（用户个人偏好 + 项目级盯控规则/历史处置经验）
 */
export const aiMemories = pgTable(
  'ai_memories',
  {
    id: text('id').primaryKey(),
    scope: text('scope').notNull().default('user'), // user | project
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    category: text('category').notNull().default('preference'), // preference | standing_rule | lesson_learned | focus_entity
    content: text('content').notNull(),
    sourceThreadId: text('source_thread_id'),
    enabled: boolean('enabled').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('ai_memories_scope_user_idx').on(t.scope, t.userId, t.enabled)]
);

/**
 * 工程规范与应急预案知识库文档表（零外部向量库依赖，原生 PostgreSQL 存储）
 */
export const aiKnowledgeDocs = pgTable(
  'ai_knowledge_docs',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    category: text('category').notNull(), // 施工规范 | 应急预案 | 质量标准 | 安全制度 | 黑土环保
    docCode: text('doc_code').notNull(),
    version: text('version').notNull().default('V1.0'),
    summary: text('summary').notNull(),
    chunkCount: integer('chunk_count').notNull().default(0),
    uploadedBy: text('uploaded_by').notNull().default('平台预置'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('ai_knowledge_docs_cat_idx').on(t.category, t.createdAt)]
);

/**
 * 知识库条款切片表（支持多词检索、关键词权重与条文精准引用溯源）
 */
export const aiKnowledgeChunks = pgTable(
  'ai_knowledge_chunks',
  {
    id: text('id').primaryKey(),
    docId: text('doc_id')
      .notNull()
      .references(() => aiKnowledgeDocs.id, { onDelete: 'cascade' }),
    sectionRef: text('section_ref').notNull(),
    heading: text('heading').notNull(),
    content: text('content').notNull(),
    keywords: jsonb('keywords').$type<string[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [index('ai_knowledge_chunks_doc_idx').on(t.docId, t.sortOrder)]
);
