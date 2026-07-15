# LingXi 宝塔更新说明

## 本轮部署规则优化

- 更新时间：2026-07-13 16:39（Asia/Shanghai）。
- 本轮只优化 `DEPLOY_RULES.md` 的服务器更新方式，未修改业务代码、项目结构、更新包规则、ZIP 检查规则、Prisma 规则或环境变量保护规则。
- 依赖变化：NO。
- 本轮不需要执行 `npm ci`，默认跳过 `npm ci`。
- 只有 `package.json`/`package-lock.json` 变化、`node_modules` 不存在、`node_modules/.bin/next` 不存在或确认依赖安装异常时，服务器才执行 `npm ci`。
- 默认服务器流程：`npx prisma generate`、`npm run build`、`pm2 restart lingxi --update-env`、`pm2 save`；如果更新包包含新 migration，额外执行 `npx prisma migrate deploy`。

## 本轮打包记录

- 更新时间：2026-07-13 13:43（Asia/Shanghai）。
- 本轮新增/修改：Stirling-PDF 配置收紧为必须使用服务端 API Key，Stirling client 始终发送 `X-API-KEY`，缺少 Key 时拒绝请求；同步更新 `.env.example`、部署文档、开发状态文档和相关测试。
- 主要文件：`.env.example`、`src/lib/stirling/config.ts`、`src/lib/stirling/client.ts`、`tests/api/stirling-client.test.ts`、`docs/stage16.1-stirling-pdf-deployment.md`、`LINGXI_DEVELOPMENT_STATUS.md`。
- 是否修改业务代码：是，涉及 Stirling-PDF 服务端配置和安全校验；不修改登录 Cookie、额度模型、数据库结构或线上 storage。
- `prisma/schema.prisma` 是否变化：否。
- 是否新增 migration：否；现有 5 个 migration 会完整打包。
- 是否需要新增或修改服务器环境变量：需要在服务器 `.env` 中配置真实的 `STIRLING_PDF_API_KEY`，并保留 `STIRLING_PDF_URL`、`STIRLING_PDF_TIMEOUT_MS`；更新包不包含真实 `.env`。
- 本地 `public` 目录当前不存在，因此不进入 ZIP；示例环境变量、Stirling 文档、测试、源码和配置会按默认包含策略进入 ZIP。

## 本轮打包记录

- 更新时间：2026-07-13 12:46（Asia/Shanghai）。
- 本轮新增/修改：Stirling-PDF 服务端适配、PDF 压缩/旋转/文字水印高级 API、PDF 工具面板接入、错误脱敏和对应 API/数据库测试；新增 `docs/stage16.1-stirling-pdf-deployment.md` 部署文档。
- 主要文件：`src/lib/stirling/config.ts`、`src/lib/stirling/client.ts`、`src/lib/stirling/errors.ts`、`src/lib/stirling/pdf.ts`、`src/app/api/pdf/advanced/route.ts`、`tests/api/stirling-client.test.ts`、`tests/integration/stirling-pdf-routes.db.test.ts`、`docs/stage16.1-stirling-pdf-deployment.md`。
- 是否修改业务代码：是，新增 PDF 高级处理能力；浏览器不直接访问 Stirling，服务端使用 `STIRLING_PDF_URL`，不修改登录 Cookie、额度模型或数据库结构。
- `prisma/schema.prisma` 是否变化：否。
- 是否新增 migration：否；现有 5 个 migration 会完整打包。
- 是否需要新增或修改服务器环境变量：需要在启用 Stirling 时配置服务器端 `STIRLING_PDF_URL`、可选 `STIRLING_PDF_TIMEOUT_MS` 和 `STIRLING_PDF_API_KEY`；不使用 `NEXT_PUBLIC_` 前缀，更新包不包含真实 `.env`。
- 本地 `public` 目录当前不存在，因此不进入 ZIP；Stirling 部署文档、`tests`、源码和配置会按默认包含策略进入 ZIP。

## 本轮打包记录

- 更新时间：2026-07-13 11:54（Asia/Shanghai）。
- 本轮新增/修改：PDF 页码范围解析、页面提取/删除、Gotenberg PDF 元数据与拆分适配、PDF 工具面板、文档工具页、相关错误处理及集成测试；新增文档 `docs/stage16-document-ecosystem-assessment.md`。
- 主要文件：`src/lib/pdf/page-range.ts`、`src/lib/gotenberg/pdf.ts`、`src/app/api/pdf/split/route.ts`、`src/components/tools/pdf-tools-panel.tsx`、`src/app/tools/document/page.tsx`、`src/lib/mock-data.ts`、相关 PDF/Gotenberg/API/前端测试。
- 是否修改业务代码：是，涉及 PDF 页面操作和文档工具体验；未修改登录 Cookie、卡密核心规则、额度模型、数据库结构或线上 storage。
- `prisma/schema.prisma` 是否变化：否。
- 是否新增 migration：否；现有 5 个 migration 会完整打包。
- 是否需要新增或修改服务器环境变量：否。
- 本地 `public` 目录当前不存在，因此不进入 ZIP；`docs/stage16-document-ecosystem-assessment.md`、`tests`、源码和配置会按默认包含策略进入 ZIP。

## 本轮打包记录

- 更新时间：2026-07-13 10:52（Asia/Shanghai）。
- 本轮新增/修改：后台系统健康检查、ToolTask 任务监控、结构化脱敏日志、统一响应/审计处理，以及对应后台页面、API 和测试；新增开发状态文档 `LINGXI_DEVELOPMENT_STATUS.md`。
- 主要文件：`src/lib/admin/system-health.ts`、`src/lib/admin/task-monitoring.ts`、`src/lib/logger.ts`、`src/app/api/admin/system-health/route.ts`、`src/app/api/admin/task-monitoring/route.ts`、`src/app/admin/system-health/page.tsx`、`src/components/admin/system-health-client.tsx`、`src/components/admin/task-monitoring-client.tsx`、`tests/api/admin-system-health-route.test.ts`、`tests/integration/task-monitoring.db.test.ts`。
- 统一处理更新：`src/lib/response.ts`、`src/lib/audit.ts` 及相关转换 API/测试同步纳入更新包。
- 是否修改业务代码：是，涉及后台运维观测、任务统计和日志脱敏；未修改数据库结构、登录 Cookie、额度商业规则或 Gotenberg 服务配置。
- `prisma/schema.prisma` 是否变化：否。
- 是否新增 migration：否；现有 5 个 migration 会完整打包，包含上一轮 `20260713012715_stage14_task_center_soft_delete`。
- 是否需要新增或修改服务器环境变量：否；健康页只显示配置状态，不泄露真实值。
- 本地 `public` 目录当前不存在，因此不进入 ZIP；`LINGXI_DEVELOPMENT_STATUS.md`、`tests`、`docs`、源码和配置会按默认包含策略进入 ZIP。

## 历史打包记录（2026-07-11）

- 更新时间：2026-07-13 10:05（Asia/Shanghai）。
- 本轮新增/修改：用户任务中心、任务详情与下载权限、用户任务历史软删除、管理员任务治理联动、最近任务展示，以及 PDF/文档转换错误处理；同时新增对应集成测试。
- 主要文件：`src/lib/task-center.ts`、`src/app/api/tool-tasks/route.ts`、`src/app/api/tool-tasks/[id]/route.ts`、`src/app/api/tool-tasks/[id]/download/route.ts`、`src/components/tools/recent-user-tasks.tsx`、`src/lib/admin/task-governance.ts`、`src/lib/gotenberg/errors.ts`、相关 PDF/文档 API 与测试文件。
- 数据库：`prisma/schema.prisma` 已增加 `ToolTask.deletedAt`；新增 migration：`prisma/migrations/20260713012715_stage14_task_center_soft_delete/migration.sql`，已确认并将完整打包。
- 是否修改业务代码：是，涉及任务中心和任务记录软删除；未修改登录 Cookie、卡密核心规则、Gotenberg 服务配置或服务器运行数据。
- 是否需要新增或修改服务器环境变量：否。
- `public` 目录当前不存在，因此不进入 ZIP；现有 `src`、`prisma`、`tests`、`docs` 和必要配置按规则进入 ZIP。

## 本轮打包记录

- 更新时间：2026-07-11 18:41（Asia/Shanghai）。
- 本轮新增/修改的主要内容：管理员用户治理相关接口（用户状态、角色、额度管理）、对应权限与治理逻辑、API 测试，以及 README 文档更新。
- 主要新增文件：`src/app/api/admin/users/[id]/quota/route.ts`、`src/app/api/admin/users/[id]/role/route.ts`、`src/app/api/admin/users/[id]/status/route.ts`、`src/lib/admin/user-governance.ts`、`tests/api/admin-user-governance-last-admin.test.ts`、`tests/api/admin-user-management-route.test.ts`、`tests/api/admin-users-source.test.ts`。
- 是否修改业务代码：是，仅涉及管理员用户管理与权限保护；未修改 PDF、Gotenberg、卡密、额度任务旧流程。
- `prisma/schema.prisma` 是否变化：否。
- 是否新增 migration：否；现有 4 个 migration 会完整打包。
- 是否需要新增或修改服务器环境变量：否；保留服务器现有 `.env`，不打包或覆盖它。
- 本地 `public` 目录当前不存在，因此不进入 ZIP；`tests`、`docs`、源码和配置会按默认包含策略进入 ZIP。

## 本次更新包

- 本轮将重新生成新的时间戳 ZIP。
- 按 `DEPLOY_RULES.md` 的默认包含、明确排除策略生成。
- 使用 `build-update-package.ps1` 运行检查、复制文件、压缩和 ZIP 二次校验。
- 本节记录上一次打包规则脚本更新；本轮业务与数据库变更以顶部“本轮打包记录”为准。

## 本次改动内容

- 本更新包按 `DEPLOY_RULES.md` 从当前工作区生成。
- 当前 Git 状态显示项目文件均为未跟踪文件，`git diff` 无已跟踪差异。
- 包含登录态 / session / cookie 修复：`lingxi_session`、`path: "/"`、`httpOnly: true`、`sameSite: "lax"`、`COOKIE_SECURE` 环境变量控制。
- 包含 `/dashboard` 动态渲染、auth API 动态读取 Cookie、登录/注册后刷新登录态。
- 包含文档转换能力：`/api/document/convert`、文档工具页 Office 转换面板、Gotenberg Office/HTML/Image/Markdown 转换封装。
- 包含 URL 转 PDF 能力：`/api/pdf/from-url`、URL 转 PDF 面板、Gotenberg URL 转换封装。
- 包含 URL 安全策略：私网/本机地址拦截、URL policy 校验。
- 包含前端布局组件更新：`src/components/layout/page-shell.tsx`。
- 包含现有 Prisma schema、seed、migrations。

## 主要部署文件

- `src`
- `prisma`
- `package.json`
- `package-lock.json`
- `next.config.mjs`
- `tailwind.config.ts`
- `tsconfig.json`
- `postcss.config.mjs`
- `.eslintrc.json`
- `README.md`
- `next-env.d.ts`
- `DEPLOY_RULES.md`
- `DEPLOY_NOTES.md`

`public` 目录本地不存在，未打入更新包。

## 上传目录

上传并解压覆盖到宝塔服务器目录：

```bash
/www/wwwroot/lingxi
```

不要覆盖服务器 `.env`，不要覆盖服务器 `storage`。

## Cookie 环境变量

HTTPS 正式站建议：

```bash
COOKIE_SECURE=true
```

HTTP 测试站建议：

```bash
COOKIE_SECURE=false
```

修改 `.env` 后需要执行 PM2 重启命令。

## 服务器执行命令

```bash
cd /www/wwwroot/lingxi
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
pm2 restart lingxi --update-env
pm2 save
```

## 数据库迁移

- 是否涉及数据库迁移：否，本次未新增 migration。
- 更新包仍包含现有 `prisma/migrations`。
- 服务器使用：`npx prisma migrate deploy`。
- 正式服务器禁止使用：`npx prisma migrate reset`。

## PM2

- 是否需要重启 PM2：是。
- 命令：`pm2 restart lingxi --update-env`。

## 本地检查结果

- `npm run lint`：通过。
- `npm run typecheck`：通过。
- `npm run test`：通过，31 个测试文件、99 个测试通过。
- `npm run build`：通过。

## 打包排除项

- 未包含 `node_modules`。
- 未包含 `.next`。
- 未包含 `.env`。
- 未包含顶层 `storage`。
- 未包含 `.git`。
- 未包含日志文件。
- 未包含截图文件。
- 未包含旧更新包。

## 打包脚本

- `build-update-package.ps1` 会自动排除依赖、构建产物、真实环境变量、运行数据、开发工具目录、日志、历史压缩包和根目录开发截图。
- `tests`、`docs`、配置文件和环境变量示例只要在项目中存在，就会自动进入更新包。
- 可通过 `npm run deploy:package` 直接执行完整流程。
