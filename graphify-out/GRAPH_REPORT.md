# Graph Report - 吉黑高速原型  (2026-11-28)

## Corpus Check
- 320 files · ~265,413 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 4, .bat 4, .example 1)

## Summary
- 1933 nodes · 6245 edges · 61 communities (54 shown, 7 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.81)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- 共享UI组件与质量组件
- 备料管理模块
- 机械管理模块
- 视频监控前端
- 信息发布前端
- 黑土地保护模块
- 人员管理模块
- 智慧提速模块
- 平安工地模块
- 进度管理前端
- 进度与首页后端
- Blender模型生成脚本
- 质量后端与鉴权
- Cesium引擎核心
- 无人机巡检后端
- 计量管理后端
- 综合首页模块
- 信息发布后端
- 视频监控后端
- 模块注册与路由壳层
- 数据库种子与用户管理
- 安全管理后端
- 鉴权守卫与审计
- 平台壳层布局
- 交接文档与模块注册
- 安全管理前端
- 无人机巡检前端
- Docker部署编排
- 数据库连接层
- 平台架构交接文档
- 无人机弹窗组件
- 开发依赖配置
- 无人机航线与引擎接入
- 无人机隐患识别
- 无人机实时巡检
- 公路三维资产
- 安全总览与台账
- TypeScript配置
- 巡检与构建脚本
- API会话校验
- 全局状态与弹窗
- 安全图表组件
- 工程优化阶段记录
- AI助手前端
- 生产依赖配置
- 安全模块入口
- 无人机种子数据
- 无人机巡检总览
- 工程命令脚本
- Better Auth路由
- API查询缓存钩子
- CDP巡检客户端
- RBAC权限与演示账号
- AI供应商解析
- 安全种子数据
- 根布局
- Drizzle迁移配置
- Node引擎约束
- PostCSS配置

## God Nodes (most connected - your core abstractions)
1. `next` - 148 edges
2. `drizzle-orm` - 119 edges
3. `db` - 115 edges
4. `react` - 101 edges
5. `requireSession()` - 89 edges
6. `lucide-react` - 83 edges
7. `usePlatformStore` - 77 edges
8. `GlassPanel()` - 72 edges
9. `getGlobalCesiumEngine()` - 63 edges
10. `StatusBadge()` - 62 edges

## Surprising Connections (you probably didn't know these)
- `Nginx+PostgreSQL 本地/内网部署说明` --references--> `start-nginx.bat 代理启动脚本`  [EXTRACTED]
  deploy/nginx/README.md → HANDOFF.md
- `Nginx+PostgreSQL 本地/内网部署说明` --conceptually_related_to--> `G1211 吉黑高速明水至北安段综合管理平台`  [INFERRED]
  deploy/nginx/README.md → HANDOFF.md
- `Nginx+PostgreSQL 本地/内网部署说明` --references--> `pg-start.bat 数据库启动脚本`  [EXTRACTED]
  deploy/nginx/README.md → HANDOFF.md
- `GET()` --calls--> `requireSession()`  [EXTRACTED]
  src/app/api/v1/m04/ai-alerts/route.ts → src/lib/api/auth-guard.ts
- `GET()` --calls--> `requireSession()`  [EXTRACTED]
  src/app/api/v1/m04/risks/route.ts → src/lib/api/auth-guard.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **统一平台壳层组成（路由+拆包+AI浮球+弹窗+样式+顶栏）** — src_app_platform_module_subpage_page, src_components_shell_modulestageloader, handoff_aifloatingdrawer, handoff_globalmodalhost, src_styles_platform_shell, handoff_topheader [EXTRACTED 0.90]
- **auth-guard 与 audit 收敛供 m04~m14 复用** — src_lib_api_auth_guard, src_lib_api_audit, handoff_m04_safety, handoff_m05_staff, handoff_m06_machine, handoff_m07_material, handoff_m08_measure, handoff_m09_uav, handoff_m10_video, handoff_m11_speed, handoff_m12_pingan, handoff_m13_publish, handoff_m14_blacksoil [EXTRACTED 0.85]
- **终验基线全链路校验（typecheck/build/smoke 经 Nginx 验证 Auth/DB/AI/Cesium）** — handoff_cmd_typecheck, handoff_cmd_build, handoff_cmd_smoke_next, tests_smoke_64, handoff_nginx, handoff_postgresql, handoff_better_auth, handoff_ai_sdk, src_lib_cesium_engine [EXTRACTED 0.85]

## Communities (61 total, 7 thin omitted)

### Community 0 - "共享UI组件与质量组件"
Cohesion: 0.05
Nodes (113): ColumnDef, DataTable(), GlassPanel(), KpiCard(), KpiCardProps, DonutSvg(), StatusBadge(), BeamYardSubPage() (+105 more)

### Community 1 - "备料管理模块"
Cohesion: 0.06
Nodes (73): batchTestItemSchema, PATCH(), patchBatchSchema, GET(), GET(), PATCH(), patchReportSchema, GET() (+65 more)

### Community 2 - "机械管理模块"
Cohesion: 0.06
Nodes (67): GET(), PATCH(), patchEquipmentSchema, GET(), GET(), handleSupplement(), PATCH(), POST() (+59 more)

### Community 3 - "视频监控前端"
Cohesion: 0.06
Nodes (66): captureSchema, GET(), PlaybackSegmentMeta, videoEvidenceCaptures, AirGroundSubPage(), applyMatchedPair(), handleMatchQuery(), AirGroundSubPageProps (+58 more)

### Community 4 - "信息发布前端"
Cohesion: 0.07
Nodes (50): GET(), PublishOrderAuditEntry, PublishOrderStepTimes, PublishPlanTriggerLog, LedBoardPreview(), LedBoardPreviewProps, OverviewResponse, OverviewSubPage() (+42 more)

### Community 5 - "黑土地保护模块"
Cohesion: 0.07
Nodes (49): GET(), SplitImageCompare(), SplitImageCompareProps, BlacksoilComplianceStatus, blacksoilParcels, BlacksoilPoint2D, EpochNotesMap, EpochSeriesMap (+41 more)

### Community 6 - "人员管理模块"
Cohesion: 0.06
Nodes (43): PATCH(), patchAnomalySchema, GET(), GET(), GET(), PATCH(), patchRoleSchema, PATCH() (+35 more)

### Community 7 - "智慧提速模块"
Cohesion: 0.09
Nodes (53): speedAlgoRecords, SpeedAlgoSource, SpeedAuditHistoryItem, SpeedBatchSummaryItem, SpeedDirectionMetrics, SpeedFeedbackDevice, SpeedGeometryCheck, speedReplayScenarios (+45 more)

### Community 8 - "平安工地模块"
Cohesion: 0.09
Nodes (41): GET(), PATCH(), patchTopicSchema, createTopicSchema, GET(), POST(), toTopicDTO(), formatStampLabel() (+33 more)

### Community 9 - "进度管理前端"
Cohesion: 0.08
Nodes (36): lucide-react, react, GlassPanelProps, BimSimSubpage(), dateToMs(), FALLBACK_BIM_OBJECTS, getTaskStateAtDate(), msToDate() (+28 more)

### Community 10 - "进度与首页后端"
Cohesion: 0.06
Nodes (34): updateBimSchema, MONTH_FACTORS, VALID_MONTHS, updateNodeSchema, createReportSchema, fmtNum(), GET(), MONTH_FACTORS (+26 more)

### Community 11 - "Blender模型生成脚本"
Cohesion: 0.12
Nodes (33): 4D BIM 模型资产（16 套 .glb）, add_beam_between(), add_box(), add_cylinder(), add_mesh_object(), add_pitched_roof(), add_sloped_abutment_x(), add_trapezoid_prism_x() (+25 more)

### Community 12 - "质量后端与鉴权"
Cohesion: 0.11
Nodes (25): beamPatchSchema, PATCH(), issuePatchSchema, PATCH(), createIssueSchema, POST(), labPatchSchema, PATCH() (+17 more)

### Community 13 - "Cesium引擎核心"
Cohesion: 0.07
Nodes (6): buildAssetRoamSpec(), createLocalDarkImageryProvider(), JiheiCesiumEngine, registerCustomMaterials(), getPointAtRatio(), sampleRoutePose()

### Community 14 - "无人机巡检后端"
Cohesion: 0.13
Nodes (34): PATCH(), patchClueSchema, livePostSchema, POST(), PATCH(), patchReportSchema, createReportSchema, POST() (+26 more)

### Community 15 - "计量管理后端"
Cohesion: 0.10
Nodes (30): zod, upsertConfigSchema, GET(), querySchema, GET(), querySchema, patchSchema, createRecordSchema (+22 more)

### Community 16 - "综合首页模块"
Cohesion: 0.13
Nodes (31): useApiQuery(), LEGACY_ICONS, MANAGEMENT_TAB_DEFS, ROAMING_STATIONS, RoamingStationItem, STATIC_POI_OBJECTS, DATE_PRESETS, MilestoneSubPage() (+23 more)

### Community 17 - "信息发布后端"
Cohesion: 0.18
Nodes (24): next, orderActionSchema, POST(), createOrderSchema, POST(), PATCH(), updatePlanSchema, POST() (+16 more)

### Community 18 - "视频监控后端"
Cohesion: 0.12
Nodes (27): handleRecheck(), PATCH(), POST(), recheckSchema, PATCH(), patchCameraSchema, DELETE(), PATCH() (+19 more)

### Community 19 - "模块注册与路由壳层"
Cohesion: 0.09
Nodes (22): DEMO_ACCOUNTS, LoginForm(), LoginPage(), loadingFallback(), MODULE_COMPONENTS, ModuleStageSkeleton(), preloadedModules, preloadModule() (+14 more)

### Community 20 - "数据库种子与用户管理"
Cohesion: 0.09
Nodes (21): createThreadSchema, createUserSchema, patchUserSchema, pool, aiMessages, aiThreads, account, session (+13 more)

### Community 21 - "安全管理后端"
Cohesion: 0.17
Nodes (24): PATCH(), patchAiAlertSchema, GET(), GET(), PATCH(), patchHazardSchema, createHazardSchema, GET() (+16 more)

### Community 22 - "鉴权守卫与审计"
Cohesion: 0.17
Nodes (22): SECTION_NAME_BY_ID, POST(), retryDispatchSchema, auditStrategySchema, POST(), formatNowLabels(), generateNextBatchId(), recordSpeedAudit() (+14 more)

### Community 23 - "平台壳层布局"
Cohesion: 0.12
Nodes (18): PlatformLayout(), ModuleIndexPage(), CesiumBackdrop(), bootCesium(), ensureCesiumStylesheet(), AiFloatingDrawer(), AiFloatingDrawerBody, CmdItem (+10 more)

### Community 24 - "交接文档与模块注册"
Cohesion: 0.14
Nodes (26): Dockerfile 容器构建, .dockerignore, pnpm db:seed（幂等初始化基础/演示数据）, GlobalModalHost 全局弹窗宿主, m02 进度管理（/progress/*，5页）, m03 质量管理（/quality/*，6页）, m04 安全管理（/safety/*，5页）, m05 人员管理（/staff/*，2页） (+18 more)

### Community 25 - "安全管理前端"
Cohesion: 0.15
Nodes (20): HazardsListResponse, ReviewSubPage(), renderRiskIcon(), riskSeverityColor(), RisksResponse, RiskSubPage(), handleFlyDirection(), handleSelectRisk() (+12 more)

### Community 26 - "无人机巡检前端"
Cohesion: 0.12
Nodes (18): UavTimelineStep, A4ReportSheet(), ReportsResponse, ReportsSubPage(), TasksResponse, TasksSubPage(), NewReportDraftModal, NewTaskModal (+10 more)

### Community 27 - "Docker部署编排"
Cohesion: 0.08
Nodes (25): environment, image, ports, restart, volumes, ALLOW_DEMO_LOGIN, BETTER_AUTH_SECRET, BETTER_AUTH_URL (+17 more)

### Community 28 - "数据库连接层"
Cohesion: 0.14
Nodes (13): 优化阶段4 前后端数据链路与数据库收敛, drizzle-orm, buildFallbackAnswer(), extractLastUserText(), POST(), updateSectionSchema, globalForDb, parsedMax (+5 more)

### Community 29 - "平台架构交接文档"
Cohesion: 0.14
Nodes (25): jihei-platform.conf Nginx 站点配置, pnpm start:next（启动 standalone 服务）, Nginx+PostgreSQL 本地/内网部署说明, start-nginx.bat 代理启动脚本, GEMINI.md 工作区开发规范, 系统界面示意图 PNG 基准, pnpm build（生成 .next/standalone）, pnpm db:push（推送 Drizzle Schema） (+17 more)

### Community 30 - "无人机弹窗组件"
Cohesion: 0.16
Nodes (24): ClueFullImageModal(), ClueLocateMapModal(), FleetModal(), HangarDetailModal(), LinkDuplicateModal(), LinkedSafetyLedgerModal(), LiveEventsModal(), LiveFullscreenModal() (+16 more)

### Community 31 - "开发依赖配置"
Cohesion: 0.12
Nodes (23): description, devDependencies, postcss@^8.5.0, tailwindcss@^4.1.0, @tailwindcss/postcss@^4.1.0, tsx@^4.19.4, @types/node@^22.15.0, @types/pg@^8.11.11 (+15 more)

### Community 32 - "无人机航线与引擎接入"
Cohesion: 0.15
Nodes (13): AiFloatingDrawerBody(), handleSend(), getGlobalCesiumEngine(), DEFAULT_HANGARS, flyCameraToBounds(), RoutesSubPage(), handleCloneTemplate(), NewRouteModal (+5 more)

### Community 33 - "无人机隐患识别"
Cohesion: 0.14
Nodes (16): UavClueBox, HazardsResponse, HazardsSubPage(), ClueFullImageModal, ClueLocateMapModal, LinkDuplicateModal, LinkedSafetyLedgerModal, CLUE_STATUS_OPTIONS (+8 more)

### Community 34 - "无人机实时巡检"
Cohesion: 0.20
Nodes (20): buildMiniRoutePts(), LiveResponse, LiveSubPage(), handleConfirmRth(), handleConfirmTakeover(), handleMarkClue(), handleSnapshot(), handleTogglePause() (+12 more)

### Community 35 - "公路三维资产"
Cohesion: 0.14
Nodes (15): BIM_STAGE_CONFIGS, BimStageSpec, CesiumCallbacks, POI_GEO, ROAM_GEO, RoamGeoSpec, Window, ALL_HIGHWAY_ASSETS (+7 more)

### Community 36 - "安全总览与台账"
Cohesion: 0.26
Nodes (15): AiAlertsResponse, HazardsResponse, OverviewResponse, AI_ALGORITHMS, HazardStatsDTO, PERIOD_OPTIONS, periodLabel(), RISK_CATEGORIES (+7 more)

### Community 37 - "TypeScript配置"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 38 - "巡检与构建脚本"
Cohesion: 0.15
Nodes (9): copyDir(), root, standaloneDir, findBrowser(), httpGetJson(), main(), ROUTES, sleep() (+1 more)

### Community 39 - "API会话校验"
Cohesion: 0.11
Nodes (18): GET(), GET(), GET(), GET(), GET(), GET(), GET(), GET() (+10 more)

### Community 40 - "全局状态与弹窗"
Cohesion: 0.14
Nodes (14): CesiumMode, DEFAULT_MEASURE_BRIDGE, MeasureBridgeState, ModalBlock, ModalKvCell, ModalKvRow, ModalState, ModalStatItem (+6 more)

### Community 41 - "安全图表组件"
Cohesion: 0.15
Nodes (11): buildPagerNumbers(), LedgerSubPage(), handleUrge(), OverviewSubPage(), handleUrge(), renderActivityIcon(), BarItem, DonutSegment (+3 more)

### Community 42 - "工程优化阶段记录"
Cohesion: 0.16
Nodes (13): Vercel AI SDK 流式对话, AiFloatingDrawer AI 浮球抽屉, JiheiFlowLine 双向流动路线特效, m16 AI助手（/ai/*，3页）, 优化阶段1 路由拆包与壳层按需加载, 优化阶段3 样式降载、可用性与路由状态页, TopHeader 顶栏, UI 最小改动视觉优化（2026-11-28） (+5 more)

### Community 43 - "AI助手前端"
Cohesion: 0.16
Nodes (12): ai, @ai-sdk/react, preloadDrawerBody(), QUICK_PROMPTS, WELCOME_MESSAGES, AiWorkbenchModule(), handleDeleteThread(), handleNewThread() (+4 more)

### Community 44 - "生产依赖配置"
Cohesion: 0.14
Nodes (14): dependencies, ai@^7.0.183, @ai-sdk/react@^4.0.188, drizzle-orm@^0.45.4, lucide-react@^0.511.0, next@^16.4.6, pg@^8.16.0, react@^19.3.1 (+6 more)

### Community 45 - "安全模块入口"
Cohesion: 0.18
Nodes (8): AiAlertSubPage(), NavBridgeState, pendingNavBridge, SafetyModule(), handleNavigate(), handleOpenHazard(), dateToPeriod(), getAiStatusTag()

### Community 46 - "无人机种子数据"
Cohesion: 0.24
Nodes (12): uavLiveEvents, UavRouteHistoryItem, UavWaypoint, RoutesResponse, buildCluesSeed(), buildFleetSeed(), buildHangarsSeed(), buildReportsSeed() (+4 more)

### Community 47 - "无人机巡检总览"
Cohesion: 0.30
Nodes (11): flyCameraToBounds(), OverviewResponse, OverviewSubPage(), FleetModal, HangarDetailModal, OverviewRecordModal, PoiDetailModal, COVERAGE_ITEMS (+3 more)

### Community 48 - "工程命令脚本"
Cohesion: 0.18
Nodes (11): scripts, build, db:generate, db:push, db:seed, dev, lint, smoke:next (+3 more)

### Community 49 - "Better Auth路由"
Cohesion: 0.22
Nodes (6): better-auth@^1.7.28, better-auth, GET, POST, config, PUBLIC_PATHS

### Community 50 - "API查询缓存钩子"
Cohesion: 0.25
Nodes (6): m01 综合首页（/home/*，4页）, CacheEntry, queryCache, UseApiQueryOptions, UseApiQueryResult, writeCache()

### Community 52 - "RBAC权限与演示账号"
Cohesion: 0.52
Nodes (7): Better Auth RBAC 鉴权体系, 演示快捷登录（/login，ALLOW_DEMO_LOGIN）, m15 系统管理（/system/*，6页）, 超级管理员 admin（admin@jihei.cn）, 二工区总工 engineer（sec2@jihei.cn）, 总监理工程师 supervisor（supervisor@jihei.cn）, 数字展厅讲解员 viewer（guide@jihei.cn）

### Community 53 - "AI供应商解析"
Cohesion: 0.38
Nodes (5): @ai-sdk/openai-compatible@^3.0.96, @ai-sdk/openai-compatible, GET(), resolveAiProvider(), ResolvedAiProvider

### Community 54 - "安全种子数据"
Cohesion: 0.53
Nodes (5): buildAiAlertsSeed(), buildHazardsSeed(), buildRiskPointsSeed(), seedM04(), SECTION_NAME_BY_ID

## Ambiguous Edges - Review These
- `GEMINI.md 工作区开发规范` → `双轨兼容层（已退役清理）`  [AMBIGUOUS]
  GEMINI.md · relation: conceptually_related_to

## Knowledge Gaps
- **6 isolated node(s):** `JiheiFlowLine 双向流动路线特效`, `pnpm dev（开发服务 :3000）`, `pnpm start:next（启动 standalone 服务）`, `系统界面示意图 PNG 基准`, `Dockerfile 容器构建` (+1 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 502 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `信息发布后端` to `共享UI组件与质量组件`, `备料管理模块`, `机械管理模块`, `视频监控前端`, `信息发布前端`, `黑土地保护模块`, `人员管理模块`, `平安工地模块`, `进度管理前端`, `进度与首页后端`, `质量后端与鉴权`, `无人机巡检后端`, `计量管理后端`, `综合首页模块`, `视频监控后端`, `模块注册与路由壳层`, `数据库种子与用户管理`, `安全管理后端`, `鉴权守卫与审计`, `平台壳层布局`, `交接文档与模块注册`, `数据库连接层`, `开发依赖配置`, `无人机航线与引擎接入`, `无人机实时巡检`, `安全总览与台账`, `全局状态与弹窗`, `工程优化阶段记录`, `AI助手前端`, `生产依赖配置`, `安全模块入口`, `Better Auth路由`, `AI供应商解析`, `根布局`?**
  _High betweenness centrality (0.287) - this node is a cross-community bridge._
- **What connects `JiheiFlowLine 双向流动路线特效`, `pnpm dev（开发服务 :3000）`, `pnpm start:next（启动 standalone 服务）` to the rest of the system?**
  _6 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `共享UI组件与质量组件` be split into smaller, more focused modules?**
  _Cohesion score 0.05181992337164751 - nodes in this community are weakly interconnected._
- **Why does `react` connect `进度管理前端` to `共享UI组件与质量组件`, `备料管理模块`, `机械管理模块`, `视频监控前端`, `信息发布前端`, `黑土地保护模块`, `人员管理模块`, `智慧提速模块`, `平安工地模块`, `综合首页模块`, `模块注册与路由壳层`, `平台壳层布局`, `安全管理前端`, `无人机巡检前端`, `无人机弹窗组件`, `开发依赖配置`, `无人机航线与引擎接入`, `无人机隐患识别`, `无人机实时巡检`, `安全总览与台账`, `全局状态与弹窗`, `AI助手前端`, `生产依赖配置`, `安全模块入口`, `无人机巡检总览`, `API查询缓存钩子`?**
  _High betweenness centrality (0.123) - this node is a cross-community bridge._
- **Should `备料管理模块` be split into smaller, more focused modules?**
  _Cohesion score 0.062285223367697595 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `进度管理前端` to `共享UI组件与质量组件`, `备料管理模块`, `机械管理模块`, `视频监控前端`, `信息发布前端`, `黑土地保护模块`, `人员管理模块`, `智慧提速模块`, `平安工地模块`, `综合首页模块`, `模块注册与路由壳层`, `平台壳层布局`, `安全管理前端`, `无人机巡检前端`, `无人机弹窗组件`, `开发依赖配置`, `无人机航线与引擎接入`, `无人机隐患识别`, `无人机实时巡检`, `安全总览与台账`, `全局状态与弹窗`, `AI助手前端`, `生产依赖配置`, `无人机巡检总览`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `GEMINI.md 工作区开发规范` and `双轨兼容层（已退役清理）`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._