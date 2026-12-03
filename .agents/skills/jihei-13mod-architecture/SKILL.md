---
name: jihei-13mod-architecture
description: 吉黑高速明北项目展厅综合管理平台 13 模块开发框架、路由分组、数据口径标记与防嵌套规范。在本工作区新增/重构业务模块、修改路由或接入外部系统时使用。
---

# 吉黑高速明北项目 — 13 模块全栈架构规范

本技能固化《吉黑高速明北项目展厅综合管理平台开发框架整体构思情况说明（2026-12-01）》的架构约束、展示口径与并行协作标准。

## 1. 13 一级模块与 85 规范路由映射

| 编号 | 一级模块 | 顶栏显示 | 二级分组 / 规范子页（共 85 页） |
|---|---|---|---|
| `01` | `home` 综合首页 | 是 | `overview`, `roaming`, `milestone`, `showcase`（严格 6 专题 + 5 项摘要） |
| `02` | `progress` 进度管理 | 是 | 进度管控(`overview`, `report`, `plan`, `bim`) / 计量协同(`measure-overview`, `measure-sections`, `measure-compare`, `measure-records`) / 现场影像(`site-media`) |
| `03` | `quality` 质量管理 | 是 | `overview`, `beamYard`, `mixing`（内置沥青/水泥混凝土/水稳 3 专类）, `pavement`, `lab`, `spectrum`, `issues`, `trace`, `video` |
| `04` | `safety` 安全管理 | 是 | 安全闭环(`overview`, `risk`, `ai_alert`, `ledger`, `review`) / 无人机巡检(`uav-overview`, `uav-devices`, `uav-tasks`, `uav-checklist`, `uav-routes`, `uav-preflight`, `uav-live`, `uav-media`, `uav-ai`, `uav-algo-verify`, `uav-recheck`, `uav-reports`) / 视频监控(`video-directory`, `video-patrol`, `video-playback`, `video-airground`) |
| `05` | `pingan` 平安百年品质工程 | 是 (`平安百年`) | `showcase`, `topics` |
| `06` | `lifecycle` 全周期管理 | 是 | 人员(`org`, `attendance`) / 机械(`equipment`, `key-archive`) / 备料(`material-overview`, `material-report`, `material-yard`, `material-inspect`) |
| `07` | `speed` 智慧提速专题 | 是 (`智慧提速`) | `traffic`, `algorithm`, `strategy`, `feedback`, `replay` |
| `08` | `publish` 信息发布 | 是 | `overview`, `templates`, `review`, `plans`, `receipts` |
| `09` | `traffic` 施工保通与交通组织 | 是 (`施工保通`) | `scheme`, `monitor`, `los`, `speed`, `patrol`, `feedback` |
| `10` | `environment` 环境监测 | 是 | `weather`（含气象雨量+预警+天气汇报）, `overview`, `parcels`, `inspection`（黑土地 3 页） |
| `11` | `system` 系统管理 | 是 | `base`, `rbac`, `integration`, `metrics`, `content`, `logs` |
| `12` | `ai` AI 小助手 | 否 (浮球/快捷) | `exhibition`, `analysis`, `field`, `center` |
| `13` | `operations` 运营预留模块 | 是 (`运营预留`) | `maintenance`, `electromechanical` |

## 2. 四处单一真相源必须同步

任何新增、重命名或删除页面的改动，必须同步更新以下 4 处：
1. `src/lib/modules/registry.ts`（`MODULE_REGISTRY` 与 `LEGACY_ROUTE_REDIRECTS`）
2. `src/components/shell/ModuleStageLoader.tsx`（`MODULE_COMPONENTS` 与 `preloadModule`）
3. `src/lib/ai/route-catalog.ts`（`ROUTE_ALIAS_ENTRIES`）
4. `tests/smoke-64.mjs`（`ROUTES` 与旧路径重定向校验）

## 3. 聚合模块防双层嵌套铁律

当父聚合模块（`ProgressModule`、`SafetyModule`、`LifecycleModule`、`EnvironmentModule`）将某子页委托给原有领域模块组件（`MeasureModule`、`UavModule`、`VideoModule`、`StaffModule`、`MachineModule`、`MaterialModule`、`BlacksoilModule`）时：
- **必须直接 `return <DelegatedModule subPageId={...} />`**；
- **严禁**再外包一层 `<section id="moduleStageHost">`，否则会导致页面高度塌陷、双层滚动条或 Cesium 模式冲突。

## 4. `DataOriginBadge` 七态口径与 13 运营预留零虚构红线

统一使用 `src/components/ui/DataOriginBadge.tsx` 显式标明数据来源与真实口径：
- `live`：已接入实测
- `external_jiaoxiao`：专项系统（交校）同步，办理状态以原系统为准
- `external_pingan`：外部平安工地关联，按来源编号去重、不重复派单/计数
- `conditional`：条件性接入（接口与日期字段确认后启用，如考勤/证书到期）
- `simulated`：模拟演示（必须与实际回放明确区分）
- `unconnected`：未接入 / 离线 / 无数据 / 缺测
- `reserved`：运营预留框架（待与北龙建养对接需求）

**绝对红线**：`13 运营预留模块`（`src/modules/m19_operations/` 与 `src/db/schema/domains/m19.ts`）严禁建造任何虚构的养护病害、养护计划工单或机电报修业务表与假数据，仅允许展示建设期继承底座统计与预留接口契约。

## 5. 技术约束

- 受保护 API 统一调用 `requireSession()`（`src/lib/api/auth-guard.ts`）或 `auth.api.getSession({ headers: await headers() })`；
- Cesium 临时实体必须走 `engine.trackModuleEntity(moduleId, ...)` 并在卸载时 `clearModuleEntities(moduleId)`；
- 图标仅使用 `lucide-react` 或纯内联 SVG/Canvas，严禁引入外部 CDN；
- 避免在未经 `<Suspense>` 包裹的客户端页面直接使用 `useSearchParams()` 阻塞静态构建，推荐在 `useEffect` 内读取 `window.location.search`。

## 6. `/teamwork` Worker 派发标准提示词模板

```markdown
【角色】吉黑高速明北项目全栈改造工程师（负责：{{MODULE_CODE}} {{MODULE_NAME}}）
【必读规范】
1. `.agents/skills/jihei-13mod-architecture/SKILL.md`
2. `.agents/skills/jihei-media-dedup-governance/SKILL.md`
3. `HANDOFF.md` 与 `src/lib/modules/registry.ts` 中本模块路由定义
【读写文件边界（严禁越界）】
- 允许读写：{{ALLOWED_PATHS}}
- 严禁修改：`registry.ts`、`src/db/schema/index.ts`、`TopHeader.tsx`、`SubNavBar.tsx`、`HANDOFF.md`
【业务口径（对齐 2026-12-01 文档）】
- 展示内容：{{SPEC_CONTENT}}
- 展示目的：{{SPEC_PURPOSE}}
【交付硬门禁】
1. 受保护 API 使用 `requireSession()` 鉴权；
2. 涉及视频/无人机影像统一走 `/api/v1/media/shared?usage={{USAGE_TAG}}`，不重复取证；
3. 使用 `DataOriginBadge` 准确标注口径；
4. 仅用 `lucide-react` 或纯内联 SVG/Canvas，零外部 CDN；
5. 自跑 `pnpm typecheck` 零报错后汇报改动文件与验证结果。
```
