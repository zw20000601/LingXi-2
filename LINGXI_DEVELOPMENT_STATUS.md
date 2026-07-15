# LingXi 灵析开发状态

## 1. 项目概览

LingXi 灵析是面向视频、文档和 PPT 处理场景的工具平台，当前核心能力包括文件转换、PDF 处理、任务记录、额度管理、受保护下载和后台治理。

技术栈：

- Next.js 14.2.5 App Router
- React 18
- TypeScript
- Tailwind CSS
- Prisma 6
- PostgreSQL
- Gotenberg 8
- zod、bcryptjs、lucide-react、npm

本地开发路径：`F:/LingXi`。

生产环境：宝塔 + PM2 + PostgreSQL + Docker Gotenberg。Gotenberg 只由 LingXi 服务端调用，推荐绑定 `127.0.0.1:3001`，不暴露给前端或公网。

## 2. 当前已完成阶段

### 第 10 阶段：Gotenberg 基础接入

- Gotenberg 接入。
- PDF merge/split 迁移到 Gotenberg。
- `pdf-lib` 移除。

### 第 11 阶段：Office 转 PDF

- Word 转 PDF。
- Excel 转 PDF。
- PPT 转 PDF。

### 第 12 阶段：HTML、Markdown、图片转 PDF

- HTML 转 PDF。
- Markdown 转 PDF。
- 图片转 PDF。
- 多图片按选择顺序合成为一个 PDF。

### 第 12.8 阶段：前台布局基础

- PageShell。
- 栅格。
- 卡片。
- 间距体系。

当前暂停 UI 优化，后续只做必要的交互和稳定性修复。

### 第 13 阶段：URL 转 PDF 与 SSRF 防护

- URL 转 PDF。
- DNS、IP、协议、端口限制。
- localhost、私网、loopback、link-local、metadata、Docker/internal hostname 拦截。
- Gotenberg URL 转换安全配置。
- 用户可见错误统一为受控中文文案。

### 第 13.5 阶段：后台用户治理与管理员免额度

- ADMIN 使用工具时免额度检查和扣减。
- ADMIN 的 ToolTask、UsageRecord 仍记录，实际 `costQuota` 为 0。
- 用户额度增加、减少、设置。
- 用户角色升降级。
- 用户启用、禁用。
- 最后一个有效管理员保护。
- 自己不能降级或禁用自己。
- 额度、角色、状态修改写入 AuditLog。
- 禁用用户已有 session 失效。

### 第 14 阶段：任务中心与转换稳定性

- 用户任务中心接入真实 ToolTask。
- ToolTask、ToolTaskFile、UsageRecord、AuditLog 统一关联治理。
- 用户查看自己的任务详情、状态、文件和失败原因。
- 成功任务使用受保护下载链接。
- 用户历史记录支持软删除，不直接删除任务或物理文件。
- 后台任务详情包含用户、文件、状态、额度、完成时间、失败原因和 AuditLog。
- 转换失败错误统一脱敏，不返回 Gotenberg URL、服务器路径、堆栈或内部服务错误。
- retention policy 和 storage governance 继续负责文件生命周期。
- 移除生产页面假任务、假下载记录和假统计数据；测试 fixture 保留。

## 3. 当前系统架构

主要目录：

```text
src/app             Next.js 页面、布局、API Route
src/components       前台、后台、共享 UI 组件
src/lib              auth、quota、任务、文件、Gotenberg、安全、审计服务
prisma               schema、migration、seed
tests                API、DB 集成和安全测试
storage              uploads、outputs、tmp，不放入 public
```

重要模块：

- `auth`：注册、登录、登出、session cookie、当前用户、管理员权限。
- `quota`：额度创建、增加、消费、幂等任务创建、ADMIN 免额度规则。
- `ToolTask`：所有工具任务的统一主记录。
- `ToolTaskFile`：任务输入/输出文件记录和文件治理状态。
- `UsageRecord`：任务额度使用记录和结果记录。
- `AuditLog`：用户、任务、文件、额度、策略和后台操作审计。
- `retention policy`：可配置文件保留策略，只生成 dry-run 和 CSV 预览，不自动删除。
- `storage governance`：文件标记、取消标记、管理员二次确认删除、缺失/孤儿文件检查。
- `gotenberg`：服务端 Gotenberg client、health check、PDF、Office、Chromium 转换能力。

## 4. 数据模型说明

- `User`：账号、角色、状态、session、额度和任务关系。
- `UserQuota`：总额度、已使用额度、剩余额度。
- `Session`：session token 哈希、用户关系和过期时间，不保存明文 token。
- `ToolTask`：统一任务记录，保存用户、工具、状态、额度、幂等键、错误、完成时间和历史软删除时间。
- `ToolTaskFile`：输入/输出文件记录，保存安全文件名、MIME、大小、相对 storage 路径和治理状态。
- `UsageRecord`：额度使用和任务结果记录，通过 `taskId` 关联 ToolTask。
- `AuditLog`：操作者、目标、action、时间和脱敏 metadata。
- `RetentionPolicy`：当前 active 文件保留策略，供 dry-run 和 CSV 报告使用。
- `ActivationCode`：卡密、额度面额、使用状态和兑换关系。
- `ApiProviderConfig`：后台 API 配置，前端只接收脱敏 key 信息。
- `Announcement`：后台公告。

关键关系：

```text
User
 ├─ UserQuota
 ├─ Session[]
 ├─ ToolTask[]
 └─ UsageRecord[]

ToolTask
 ├─ ToolTaskFile[]
 └─ UsageRecord[]
```

## 5. 当前功能清单

### 用户端

- 注册、登录、登出。
- PDF 合并、PDF 拆分。
- URL 转 PDF，带 SSRF 防护。
- Word、Excel、PPT 转 PDF。
- HTML、Markdown、图片转 PDF。
- 多图片合成 PDF。
- 任务记录、详情、失败原因。
- 成功文件受保护下载。
- 额度查看和卡密兑换。
- 用户历史任务软删除。

### 后台

- 数据概览。
- 用户管理、额度、角色、状态治理。
- 卡密管理。
- API 配置管理和 key 脱敏展示。
- 公告管理。
- ToolTask 任务列表和任务详情。
- ToolTaskFile 文件治理。
- retention policy 配置。
- dry-run 清理报告和安全 CSV 导出。
- AuditLog 查询、筛选和 Retention Policy 变更历史。
- Gotenberg health 检查。
- 隐藏系统健康检查页：`/admin/system-health`。
- ToolTask 转换监控（今日/时间范围汇总、按工具成功失败统计）。

## 6. 当前固定规则

前台导航：

```text
/
/tools
/tools/video
/tools/document
/tools/ppt
/dashboard
```

后台导航：

```text
/admin
/admin/cards
/admin/users
/admin/api-config
/admin/announcements
```

任务治理、审计、文件治理和 retention policy 只能作为 `/admin` 数据页二级区域或隐藏入口，不新增第六个主导航。

禁止：

- 修改固定导航。
- 重新引入 `pdf-lib`。
- 前端访问 Gotenberg。
- 使用 `NEXT_PUBLIC_GOTENBERG_URL`。
- 大规模 UI 重构。
- 自动清理、批量删除或一键清空 storage。
- 修改既有额度商业规则。
- 执行 `prisma migrate reset`。
- 执行 `prisma db push --force-reset`。
- 清空、重建或覆盖线上数据库。

## 7. 部署信息

生产环境：宝塔、PM2、PostgreSQL、Docker Gotenberg。

常用部署命令：

```bash
npx prisma migrate deploy
npx prisma generate
npm run build
pm2 restart lingxi --update-env
```

Gotenberg 推荐启动：

```bash
docker run -d \
  --name gotenberg \
  --restart unless-stopped \
  -p 127.0.0.1:3001:3000 \
  gotenberg/gotenberg:8
```

健康检查：

```bash
curl http://127.0.0.1:3001/health
```

生产更新顺序：备份并确认数据库连接；上传代码；仅在包含 migration 时执行 `npx prisma migrate deploy`；执行 `npx prisma generate`；执行 `npm run build`；执行 `pm2 restart lingxi --update-env`；检查 `/api/auth/me`、`/dashboard`、`/tools/document`、`/admin/system-health` 和转换 API。

## 8. 当前待开发方向

### 第 15 阶段：系统稳定性增强与生产运维完善

- 新增隐藏管理员健康页：`/admin/system-health`，不新增后台导航。
- 健康检查覆盖 PostgreSQL 响应时间/版本/数据规模、Gotenberg health、storage 目录读写、必要环境变量配置状态和磁盘可用空间。
- 健康响应只返回 `configured`/`missing` 等状态，不返回连接串、密钥、服务器路径或内部服务地址。
- `/admin` 数据页增加 ToolTask 真实监控：今日或指定时间范围的总量、成功量、失败量、成功率、平均处理时间和按工具聚合统计。
- 新增关键转换链路结构化日志：任务创建、转换开始、成功和失败均包含 requestId/taskId/toolType，日志会脱敏 token、cookie、连接串、URL 和服务器路径。
- 公共 API 失败响应兼容原有 `error` 字段，并统一提供顶层 `code`、`message`；关键转换接口继续返回受控中文错误。
- 复查 auth、管理员接口、受保护下载、上传校验、URL 转 PDF SSRF 防护以及 storage governance；未发现需要改变既有转换流程的回归问题。
- 不实现自动备份、定时任务、告警推送、重试队列或自动清理。

### 第 16 阶段建议：稳定性观测持续完善

- 在确认容量和告警渠道后，再单独评估告警通知与运行日志采集。
- 评估任务查询分页、长期 AuditLog 保留和备份状态接入。
- 任何自动重试、定时治理或自动备份均需单独设计和安全验收，不在当前阶段默认开启。

### 第 16 阶段：文档转换生态扩展（当前增量）

- 新增 PDF 页面提取：支持单页、多页和范围，沿用 Gotenberg PDF Engines split。
- 新增 PDF 删除页面：读取 PDF 页数后校验删除范围，仅生成保留页，拒绝删除全部页面。
- 新工具复用现有登录、上传安全、ToolTask、quota、ToolTaskFile、UsageRecord、AuditLog、storage 和受保护下载链路；无需 Prisma migration。
- `/tools/document` 内部增加文档转换、PDF 工具和网页转换分类入口；顶部导航不变。
- PDF 压缩、逐页旋转、JPG/PNG 互转、图片压缩和 PDF→Office 已完成技术评估，当前 Gotenberg 能力不适合可靠实现，未伪装为可用功能。详见 `docs/stage16-document-ecosystem-assessment.md`。

### 第 16.1 阶段：Stirling-PDF 接入与 PDF 高级处理

- 新增仅服务端使用的 `src/lib/stirling` 配置、请求、错误脱敏和 PDF 操作封装；不允许 `NEXT_PUBLIC_STIRLING_PDF_URL`，浏览器不会直接访问 Stirling。
- 新增 `POST /api/pdf/advanced`，支持 PDF 压缩、90/180/270 度旋转（可选页码范围）与基础文字水印（文字不超过 100 字、透明度 0.1-1、固定位置白名单）。
- 三项操作都复用登录、上传校验、ToolTask、额度（ADMIN 免扣）、ToolTaskFile、UsageRecord、AuditLog、storage/outputs 与受保护下载；失败落为 `FAILED`，仅返回中文脱敏提示。
- 既有 PDF 页面提取和删除继续由 Gotenberg 处理，未为迁移而迁移。
- 生产部署使用内部 Docker 绑定 `127.0.0.1:3002:8080`；环境变量为 `STIRLING_PDF_URL`、`STIRLING_PDF_TIMEOUT_MS` 和必填的服务端 `STIRLING_PDF_API_KEY`。部署和真实验收步骤见 `docs/stage16.1-stirling-pdf-deployment.md`。
- 代码验证：`npm run lint`、`npm run typecheck`、`npm test`（40 files / 125 tests）、`npm run test:db`（20 files / 59 tests）和 `npm run build` 通过；本地未配置或启动 Stirling，因此真实容器 E2E 需在宝塔部署后执行。

## 9. Codex 开发规则

以后开发必须：

1. 先检查现有代码、Prisma schema、migration、测试和运行环境。
2. 不重复实现已有功能，优先复用现有 service、auth、quota、task 和 audit 逻辑。
3. 不修改固定导航。
4. 不破坏 PDF、Office、HTML、Markdown、图片和 URL 转换链路。
5. 不执行危险数据库操作，不 reset、不 force-reset、不清空线上数据。
6. 所有重要修改写入 AuditLog，metadata 不含密码、token、cookie、API Key、绝对路径或内部服务地址。
7. 用户输入必须经过服务端校验，管理员权限不能只放在客户端。
8. storage 只能通过数据库文件记录和安全相对路径访问。
9. 完成后运行与改动范围匹配的 lint、typecheck、test、DB test 和 build。
10. 每次开发开始输出 `PLAN`，完成后输出 `DONE`、检查结果和部署步骤。
