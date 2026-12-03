---
name: jihei-exhibition-qa-verifier
description: 吉黑高速明北项目展厅综合管理平台改造收口与交付前全链路验真清单。在任何批次开发完成、准备提交验收或展厅大屏投屏前使用。
---

# 展厅平台全链路验收与防回归门禁

## 1. 四重自动化校验门禁

按顺序执行以下命令，任何一步失败须先定位修复再继续：

```powershell
# 1. 数据库 Schema 与幂等 Seed
pnpm db:push
pnpm db:seed

# 2. TypeScript 严格类型检查
pnpm typecheck

# 3. Next.js 生产 Standalone 构建
pnpm build

# 4. 全量路由 + 重定向 + API + Cesium 无头巡检（需本地 PG 与服务运行）
pnpm smoke:next  # 85 规范路由 + 旧路由重定向 + 共享影像与运营预留 API 校验

# 5. AI 小助手全链路与运营预留反幻觉回归
node tests/verify-ai-upgrade.mjs
node tests/verify-ai-agent.mjs
```

## 2. 核心业务与展厅大屏核查单

1. **顶栏与分组二级导航**：在 `1920×1080` 与 `2560×1440` 视口下，顶栏 11 个业务模块不折行、不遮挡；进入 `04 安全管理` 切换 `安全闭环(5)` / `无人机巡检(12)` / `视频监控(4)` 三组及「全览矩阵」无溢出；
2. **一源多用影像核验**：分别打开 `/progress/site-media`、`/quality/video`、`/safety/uav-media`，确认 `/api/v1/media/shared?usage=...` 按用途精准分流且保留来源标签；
3. **旧路由零 404 重定向**：访问 `/measure/overview`、`/uav/overview`、`/video/directory`、`/staff/org`、`/blacksoil/parcels`、`/progress/bim_a`，均自动跳转至新版规范路由；
4. **运营预留反幻觉底线**：进入 `/operations/maintenance` 与 `/operations/electromechanical`，以及在 `12 AI 小助手` 提问“查询养护病害与机电报修数据”，页面与 AI 均明确说明“框架预留、待与北龙对接、不虚构运营数据”，仅展示建设期真实可继承底座统计；
5. **黑土地销项率与 Cesium 清理**：已确认问题为 0 时销项率显示 `—`；离开交互式三维页面（`overview` / `roaming` / `bim` / `uav-overview` / `uav-routes` / `weather` / `speed`）后，模块临时实体已清理。
