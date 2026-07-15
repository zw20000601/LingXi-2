# 灵析 Lingxi

实用工具聚合网站。面向普通用户、学生、职场人和内容创作者，覆盖视频工具、文档转换、PPT 工具、个人中心、会员次数、卡密兑换和后台管理。

当前阶段：前端 MVP 已完成，后端基础能力已接入 Prisma、PostgreSQL 数据模型、httpOnly session、注册/登录/登出、用户额度、卡密兑换、使用记录、后台真实 API、工具任务创建、额度扣减事务、幂等键、审计日志、限流、任务状态流转和上传安全校验。

## 运行

```bash
npm install
npm run db:generate
npm run db:studio
npm run dev
```

开发地址默认是 `http://localhost:3000`。

## 环境变量

复制 `.env.example` 为 `.env`，按本地数据库修改：

```bash
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/lingxi?schema=public"
SESSION_SECRET="replace-this-with-a-long-random-secret"
APP_URL="http://localhost:3000"
PASSWORD_SALT_ROUNDS=10
TEST_DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/lingxi_test?schema=public"
```

`SESSION_SECRET` 必须使用足够长的随机字符串。不要提交 `.env`。

## 数据库初始化

本地 PostgreSQL 准备好后运行：

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

如果没有 PostgreSQL，页面仍可构建，但真实登录、额度、卡密和后台 API 需要数据库连接后才能使用。

## 已实现页面

- `/` 首页
- `/tools` 工具汇总
- `/tools/video` 视频工具
- `/tools/document` 文档转换
- `/tools/ppt` PPT工具
- `/login` 登录页
- `/dashboard` 个人中心
- `/admin` 后台数据
- `/admin/cards` 卡密管理
- `/admin/users` 用户管理
- `/admin/api-config` API配置
- `/admin/announcements` 公告管理

## 当前边界

- 视频、文档、PPT 处理仍是 mock UI，不接真实第三方 API
- 不做真实支付
- 不接短信验证码、微信、支付宝登录
- 不做真实视频解析
- 不提供绕过平台限制、登录、DRM 或破解水印能力
- 不接对象存储和复杂队列

## 关键目录

- `src/config/navigation.ts`：前台导航与后台导航
- `src/lib/mock-data.ts`：工具、任务、用户、卡密、公告、API配置等 mock 数据
- `src/lib/db.ts`：Prisma client
- `src/lib/auth.ts`：session、密码 hash、当前用户
- `src/lib/permissions.ts`：登录和管理员权限检查
- `src/lib/quota.ts`：额度读取、增加、扣减预留
- `src/app/api`：后端 API routes
- `prisma/schema.prisma`：PostgreSQL 数据模型
- `prisma/seed.ts`：本地开发 seed
- `src/components/layout`：前台布局组件
- `src/components/admin`：后台独立布局和表格组件
- `src/components/tools`：工具卡片、上传、任务状态组件
- `src/components/home`：首页模块组件

## 本地测试账号

运行 seed 后可用：

- 管理员：`admin@lingxi.local` / `Admin123456`
- 普通用户：`user@lingxi.local` / `User123456`

这些账号仅用于本地开发。上线前必须删除或修改。

## 已接入 API

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/quota`
- `POST /api/activation-codes/redeem`
- `GET /api/usage-records`
- `GET /api/admin/stats`
- `GET /api/admin/users`
- `GET /api/admin/cards`
- `GET /api/admin/api-config`
- `GET /api/admin/announcements`
- `POST /api/admin/announcements`
- `GET /api/tool-tasks`
- `POST /api/tool-tasks`
- `GET /api/tool-tasks/:id`
- `PATCH /api/admin/tool-tasks/:id/status`
- `GET /api/admin/audit-logs`
- `POST /api/uploads/validate`

后台 API 必须管理员访问。API Key 只返回 `maskedKey`，不返回原始值。

## 第四阶段完成内容

- 新增 `/register` 注册页。
- 登录页调用真实 `/api/auth/login`。
- 顶部导航读取 `/api/auth/me`，已登录时显示用户和登出按钮。
- 登出调用 `/api/auth/logout`，服务端清理 Session。
- 个人中心读取真实用户、额度、使用记录。
- 个人中心卡密兑换调用真实接口，成功刷新额度。
- 后台五个页面接入真实 admin API。
- 工具页创建真实 `ToolTask`，同时扣减 `UserQuota` 并创建 `UsageRecord`。

## 工具任务和额度

`POST /api/tool-tasks` 要求带 `Idempotency-Key` 请求头或 `idempotencyKey` body 字段。相同用户的相同幂等键只会扣费一次，重复请求返回第一次创建的任务和当前 quota。

接口会在 Prisma transaction 内完成：

1. 检查登录态。
2. 校验工具类型和任务输入。
3. 检查剩余额度。
4. 原子扣减 `remainingQuota`，增加 `usedQuota`。
5. 创建 `ToolTask`。
6. 创建 `UsageRecord`。

当前消耗规则：

- 视频工具：1 次
- 文档转换：1 次
- PPT 工具：2 次
- PDF 工具：2 次
- 图片工具：1 次
- AI 文案：2 次

真实处理服务仍未接入，任务状态先创建为 `PENDING`。

## 第五阶段完成内容

- 幂等键：`ToolTask.idempotencyKey` + `@@unique([userId, idempotencyKey])`，按用户隔离。
- 审计日志：`AuditLog` 记录登录、注册、登出、卡密兑换、后台查看、任务创建、限流、上传校验等关键动作。
- 限流：内存 Map 开发版限流，生产环境建议替换为 Redis / Upstash / 数据库限流。
- 任务状态流转：`PENDING -> PROCESSING/FAILED`，`PROCESSING -> SUCCESS/FAILED`，终态不可随意回退。
- 上传校验：`POST /api/uploads/validate` 只校验，不保存文件，不写 public，不执行文件。

限流规则：

- 登录：5 次 / 10 分钟 / IP
- 注册：3 次 / 10 分钟 / IP
- 卡密兑换：10 次 / 10 分钟 / 用户
- 工具任务：30 次 / 10 分钟 / 用户
- 后台接口：120 次 / 10 分钟 / 管理员

## 上传安全边界

当前允许：`doc`、`docx`、`xls`、`xlsx`、`ppt`、`pptx`、`pdf`、`html`、`txt`、`png`、`jpg`、`jpeg`、`webp`。

拒绝危险扩展：`exe`、`bat`、`cmd`、`sh`、`ps1`、`js`、`mjs`、`vbs`、`scr`、`jar`、`msi`、`dll`、`php`、`asp`、`aspx`、`jsp`、`py`、`rb`、`pl`、`com`。

统一大小限制：20MB。后续会员 100MB 只预留，不在本阶段开放。

## 手动测试建议

数据库初始化后按顺序测试：

1. 打开 `/register` 注册新用户。
2. 登出后访问 `/dashboard`，确认显示未登录提示。
3. 使用 `user@lingxi.local` 登录，访问 `/dashboard`。
4. 在视频、文档、PPT 页面创建任务，确认额度扣减。
5. 额度不足时确认任务不会创建。
6. 兑换 `LINGXI-TEST-100`，确认额度增加。
7. 重复兑换同一卡密，确认失败。
8. 普通用户访问 `/admin/users`，确认无权限。
9. 管理员 `admin@lingxi.local` 登录后访问后台，确认表格加载真实数据。
10. 访问 `/admin/api-config`，确认只显示 maskedKey。
11. 用同一个 `Idempotency-Key` 重复提交 `/api/tool-tasks`，确认不重复扣费。
12. 连续错误登录超过 5 次，确认返回 429。
13. 上传 `.exe` 或超过 20MB 文件，确认拒绝并写审计日志。
14. 管理员 PATCH 任务状态，确认非法流转被拒绝。

## 第 5.5 阶段测试

测试框架：Vitest。当前包含可直接运行的单元测试，以及需要 `TEST_DATABASE_URL` 的数据库集成测试骨架。

命令：

```bash
npm run test
npm run test:api
npm run test:watch
```

当前自动化覆盖：

- 上传安全：合法 PDF/PPTX/DOCX、危险扩展、伪造 MIME、超大文件、文件名 sanitize。
- 任务状态机：合法状态流转、终态禁止回退。
- API Key 脱敏：不返回完整 secret。
- API 响应格式：`ok/success/data` 与错误响应兼容。

数据库集成测试需要先准备测试库：

```bash
TEST_DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/lingxi_test?schema=public"
npm run db:generate
npm run db:migrate
npm run test
```

当前集成测试文件已预留：

- 幂等键重复/并发不重复扣费。
- 额度不足不创建任务、不扣费。
- 未登录/普通用户/admin 权限边界。
- 登录、登出、注册、限流。
- API 配置不返回 `apiKeyEncrypted`。

没有 `TEST_DATABASE_URL` 时，这些集成测试会跳过，不会假装通过。

## 第 5.6 阶段 DB 集成测试

新增真实 Prisma / PostgreSQL 集成测试目录：`tests/integration`。

先创建测试库，示例：

```sql
CREATE DATABASE lingxi_test;
```

配置测试环境：

```bash
copy .env.test.example .env.test
```

或在当前终端设置：

```bash
set TEST_DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/lingxi_test?schema=public
set DATABASE_URL=%TEST_DATABASE_URL%
```

迁移测试库：

```bash
npm run db:generate
npm run db:test:migrate
```

运行 DB 集成测试：

```bash
npm run test:db
```

测试保护：

- `tests/helpers/test-db.ts` 会拒绝非 `lingxi_test` 的 `TEST_DATABASE_URL`。
- 测试用户邮箱使用 `test-user-*@lingxi.local` 和 `test-admin-*@lingxi.local`。
- 测试卡密使用 `TEST-CODE-*`。
- 每个 DB 测试前后按外键顺序清理测试数据。
- 不要在生产数据库或开发库上运行 `test:db`。

DB 集成断言覆盖：

- 同一用户同一幂等键重复提交不重复扣费。
- 同一幂等键并发提交只创建一个 `ToolTask` 和一个 `UsageRecord`。
- 不同幂等键会创建不同任务并分别扣费。
- 额度不足时不创建任务、不写使用记录、不改变额度。
- 卡密兑换成功会更新卡密状态、用户额度和审计日志。
- 重复兑换不会再次增加额度。
- 管理员和普通用户角色数据隔离。
- API 配置只暴露 `maskedKey`，不暴露 `apiKeyEncrypted`。
- 任务状态流转写入审计日志，`SUCCESS` 后不能回退。
- 上传拒绝写入审计日志。
- 登录/限流类审计日志不包含密码、session token。

## 第 6 阶段 PDF 合并 / 拆分

已接入第一个真实工具能力：PDF 合并和 PDF 拆分。当前 PDF 引擎已在第 10 阶段迁移到 Gotenberg，仍不接对象存储，不绕过 Lingxi 的任务、额度、审计和受保护下载流程。

能力说明：

- `POST /api/pdf/merge`：上传多个 PDF，合并为一个 PDF。
- `POST /api/pdf/split`：上传一个 PDF，按页码范围拆分为一个 PDF。
- `GET /api/tool-tasks/:id/download`：受保护下载任务结果。

本地文件存储：

- 输入文件：`storage/uploads`
- 输出文件：`storage/outputs`
- 临时目录：`storage/tmp`
- `storage/` 已加入 `.gitignore`

安全边界：

- `storage` 不放在 `public`，不能被静态访问。
- 下载必须走受保护 API。
- 普通用户只能下载自己的任务结果。
- 任务必须为 `SUCCESS` 才能下载。
- 服务器真实路径不会返回前端。
- 文件名会 sanitize。
- 只允许 PDF 文件进入 PDF 合并 / 拆分。
- 不执行用户上传文件，不解压压缩包。

额度规则：

- PDF 合并：2 次
- PDF 拆分：2 次

处理流程：

1. 登录校验。
2. 幂等键校验。
3. 上传安全校验。
4. PDF 文件合法性校验。
5. 额度扣减和 ToolTask 创建。
6. 任务状态进入 `PROCESSING`。
7. 处理成功写 `SUCCESS`、`completedAt`、输出文件。
8. 处理失败写 `FAILED` 和 `errorMessage`。
9. 返回 `downloadUrl`。

手动测试：

1. 登录普通用户。
2. 进入 `/tools/document`。
3. 选择“PDF 合并”，上传 2 个合法 PDF，点击开始合并。
4. 成功后下载结果，确认页数合并。
5. 使用同一个请求幂等键重复请求，确认不重复扣费。
6. 选择“PDF 拆分”，上传 PDF，输入 `1-2` 或 `1,3,5`。
7. 输入非法页码如 `0`、重复页码如 `1,1`，确认明确报错。
8. 上传非 PDF，确认拒绝。
9. 退出当前用户，用其他用户访问下载链接，确认被拒绝。
10. 查看后台审计日志，确认 PDF 处理事件写入。

生产建议：

- 本地 `storage` 只适合开发和单机部署。
- 生产建议换对象存储，保留受保护下载签名。
- 大文件处理建议接轻量队列，避免请求超时。

## 第 6.6 阶段本地数据库与 PDF 端到端验收

本阶段目标是把 PDF 合并 / 拆分从代码可用推进到本地 PostgreSQL 真实闭环可验收。

本地 PostgreSQL 准备：

```sql
CREATE DATABASE lingxi;
CREATE DATABASE lingxi_test;
```

`.env` 示例：

```bash
DATABASE_URL="postgresql://postgres:password@localhost:5432/lingxi?schema=public"
TEST_DATABASE_URL="postgresql://postgres:password@localhost:5432/lingxi_test?schema=public"
SESSION_SECRET="replace-this-with-a-long-random-secret"
APP_URL="http://localhost:3000"
PASSWORD_SALT_ROUNDS=10
```

不要把真实数据库密码写进 README，也不要提交 `.env`。

迁移与 seed：

```bash
npm run db:migrate
npm run db:generate
npm run db:seed
```

DB 集成测试：

```bash
npm run test:db
```

`tests/helpers/test-db.ts` 会拒绝非 `lingxi_test` 的 `TEST_DATABASE_URL`，避免误伤开发库。没有 `TEST_DATABASE_URL` 时 DB 集成测试会跳过，不会假装通过。

开发启动：

```bash
npm run dev
```

PDF 合并人工验收：

1. 打开 `/login`，用 seed 普通用户登录。
2. 打开 `/tools/document`。
3. 在 PDF 合并区域上传 2 个合法 PDF。
4. 点击开始合并。
5. 确认页面出现处理中状态，成功后出现下载按钮。
6. 确认 `storage/outputs` 有输出文件。
7. 点击下载，确认返回 PDF，链接不暴露服务器真实路径。
8. 检查数据库：`ToolTask` 为 `SUCCESS`，`completedAt` 不为空，`ToolTaskFile` 有输入和输出，`UsageRecord` 写入，`AuditLog` 写入。
9. 确认额度减少 2 次。

PDF 拆分人工验收：

1. 在 PDF 拆分区域上传 1 个合法 PDF。
2. 输入 `1-3`、`1,3,5` 或 `1-2,5`。
3. 点击开始拆分。
4. 确认成功后可以下载拆分结果。
5. 测试非法 range：空值、`0`、`-1`、`5-2`、`abc`、超过总页数。
6. 非法 range 应返回明确错误，不扣费，不生成成功任务。

下载权限验收：

1. 未登录访问 `/api/tool-tasks/:id/download` 应返回 401。
2. 普通用户只能下载自己的 `SUCCESS` 任务。
3. 普通用户不能下载别人的任务。
4. `FAILED`、`PENDING`、`PROCESSING` 任务不能下载。
5. 不存在任务或文件应返回明确错误。
6. `storage` 不在 `public`，下载必须走受保护 API。

幂等和额度验收：

1. 同一用户同一 `idempotencyKey` 重复请求，不重复扣费。
2. 不同 `idempotencyKey` 正常创建不同任务。
3. 不同用户使用相同 `idempotencyKey` 不互相影响。
4. 额度不足返回明确错误，不能扣成负数。

本阶段仍不接：LandPPT、PPT 转 PDF、视频解析、AI API、支付、对象存储、队列。

下一阶段建议：先完善后台任务详情和文件治理，再考虑对象存储或第二个真实工具能力。

仍未完成的生产级能力：

- Redis / Upstash 限流。
- 幂等键 TTL 清理。
- 更完整审计日志筛选。
- 真实文件存储。
- 真实工具处理服务。

## 后续接入顺序建议

1. 增加自动化 API 测试，覆盖幂等、限流、上传、权限、状态机
2. 引入 Redis / Upstash 限流和幂等键 TTL
3. 文件上传服务与安全扫描
4. 视频、文档、PPT API 适配层
5. 工具任务状态流转和轻量队列
6. 审计日志检索、导出、保留策略

## Stage 7: Task management, file governance, and audit backend

This stage adds admin-only task and storage visibility without changing the five main admin navigation items.

Added capabilities:

- Admin task list API: `GET /api/admin/tool-tasks`
- Admin task detail API: `GET /api/admin/tool-tasks/:id`
- Admin storage governance API: `GET /api/admin/storage`
- Admin data page secondary sections for task management and read-only file governance
- Hidden admin detail page: `/admin/tasks/:id`
- `UsageRecord.taskId` relation so quota records can be tied back to a `ToolTask`

Task list filters:

- `status`
- `toolType`
- `userId`
- `createdFrom`
- `createdTo`
- `page`
- `pageSize`

Security rules:

- All new admin APIs require server-side ADMIN checks.
- Normal users cannot access admin task list or task detail.
- Storage paths are returned as safe relative labels only.
- Absolute local paths are hidden.
- File governance is read-only in this stage; no automatic deletion is performed.
- Download API ownership checks remain unchanged.
- Storage remains outside `public`.

File governance shows:

- `storage/uploads`
- `storage/outputs`
- `storage/tmp`
- file count
- total size
- expired candidate count
- ToolTaskFile row count

Migration:

```bash
npm run db:migrate -- --name stage7_task_governance
npm run db:generate
```

Test commands:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:db
npm run build
```

Stage 7 DB test coverage:

- Admin task detail contains files, usage records, and audit logs.
- Usage records expose the corresponding `taskId`.
- Admin task detail does not expose absolute storage paths.
- Storage governance returns read-only summaries without local absolute paths.
- Existing download permission tests remain valid: owner can download SUCCESS task output, other users cannot.

Still not included:

- LandPPT
- PPT to PDF
- video parsing
- AI APIs
- payment
- object storage
- queues
- automatic storage deletion

Recommended next stage:

- Add a small admin cleanup workflow that marks stale files for review, then add a tested manual delete action behind ADMIN confirmation.

## Stage 7.5: File lifecycle governance

This stage adds manual admin file lifecycle controls. It does not add automatic cleanup, queue jobs, object storage, or new frontend tools.

Lifecycle states:

- `ACTIVE`: normal tracked file.
- `REVIEW_REQUESTED`: admin marked file for cleanup review.
- `DELETED`: admin confirmed deletion; file should no longer be downloadable.

Added schema:

- `ToolTaskFileStatus` enum.
- `ToolTaskFile.governanceStatus`.
- `ToolTaskFile.reviewReason`, `reviewedAt`, `reviewedByUserId`.
- `ToolTaskFile.deletedAt`, `deletedByUserId`, `deleteReason`, `deleteConfirmedAt`.

Added APIs:

- `PATCH /api/admin/tool-task-files/:id/review`
- `DELETE /api/admin/tool-task-files/:id/review`
- `POST /api/admin/tool-task-files/:id/delete`
- Enhanced `GET /api/admin/storage` with governance counts and recent file list.

Manual delete rules:

- ADMIN required on server.
- Delete requires `confirmText: "DELETE"`.
- Delete reason required.
- This phase only allows deleting `OUTPUT` files.
- Delete uses `ToolTaskFile.path` from DB, never a client-supplied path.
- Final path must stay inside `storage`.
- Deleted files cannot be downloaded.
- Absolute local paths are never returned to frontend.

AuditLog actions:

- `TASK_FILE_REVIEW_REQUESTED`
- `TASK_FILE_REVIEW_CLEARED`
- `TASK_FILE_DELETE_ATTEMPTED`
- `TASK_FILE_DELETED`
- `TASK_FILE_DELETE_FAILED`
- `TASK_FILE_DOWNLOAD_BLOCKED_DELETED`

Why no automatic deletion yet:

- Manual review keeps risk low.
- No cron job, no queue, no object storage lifecycle policy in this phase.
- Production cleanup should add retention rules, dry-run mode, and recovery policy first.

Commands:

```bash
npx prisma generate
npm run db:migrate -- --name stage7_5_file_governance
npm run db:generate
npm run db:seed
npm run lint
npm run typecheck
npm run test:db
npm run test
npm run build
```

Manual checks:

1. Login as admin.
2. Open `/admin`.
3. In File governance, mark ACTIVE output file for review.
4. Clear review mark.
5. Mark again, click Delete, type `DELETE`, provide reason.
6. Confirm file becomes `DELETED`.
7. Confirm physical file no longer exists.
8. Confirm owner download now returns `FILE_DELETED`.
9. Confirm normal user cannot call admin file governance APIs.
10. Confirm storage API response does not contain absolute local paths.

Still not included:

- LandPPT
- PPT to PDF
- video parsing
- AI APIs
- payment
- object storage
- queues
- automatic cleanup

Recommended next stage:

- Stage 8 can add retention policy preview and dry-run cleanup report before any batch delete.

## Stage 8: Retention policy preview and dry-run cleanup report

This stage adds cleanup analysis only. It never deletes files, never changes `ToolTaskFile` lifecycle state, and never scans arbitrary client-provided paths.

Default retention policy:

- SUCCESS output files: candidate after 30 days.
- FAILED output files: candidate after 7 days.
- tmp files: candidate after 24 hours.
- PENDING / PROCESSING tasks: suspicious after 24 hours, report only.
- REVIEW_REQUESTED files: direct cleanup candidates.
- DELETED files: counted, not cleanup candidates.
- missingOnDisk: anomaly, not deletion candidate.
- orphanOnDisk: anomaly, not deletion candidate.

Added API:

- `GET /api/admin/storage/retention/dry-run`

Query filters:

- `limit`
- `reasonCode`
- `riskLevel`
- `governanceStatus`
- `kind`

Reason codes:

- `REVIEW_REQUESTED`
- `SUCCESS_OUTPUT_EXPIRED`
- `FAILED_OUTPUT_EXPIRED`
- `TMP_EXPIRED`
- `STALE_PROCESSING_TASK`
- `MISSING_ON_DISK`
- `ORPHAN_ON_DISK`

Risk levels:

- `LOW`
- `MEDIUM`
- `HIGH`

Security rules:

- ADMIN required.
- Unauthenticated requests return 401.
- Normal users return 403.
- Dry-run never deletes physical files.
- Dry-run never updates DB lifecycle fields.
- Dry-run never writes `deletedAt`.
- No absolute local path is returned.
- AuditLog records `STORAGE_RETENTION_DRY_RUN_VIEWED` with summary-only metadata.

Admin UI:

- `/admin` includes a Retention dry-run secondary card.
- Report states: preview only, no files deleted.
- Shows candidate count, potential free space, missing file count, orphan count, policy, and candidate list.
- No batch delete button.

Commands:

```bash
npx prisma generate
npm run lint
npm run typecheck
npm run test:db
npm run test
npm run build
```

No Prisma migration required in Stage 8 because schema did not change.

Manual checks:

1. Login as admin.
2. Open `/admin`.
3. Click Generate report in Retention dry-run.
4. Confirm report appears and says no files were deleted.
5. Confirm normal user cannot call `/api/admin/storage/retention/dry-run`.
6. Confirm unauthenticated request returns 401.
7. Confirm storage and dry-run responses do not contain local absolute paths.
8. Confirm REVIEW_REQUESTED file appears as candidate.
9. Confirm dry-run does not change `governanceStatus` or `deletedAt`.
10. Confirm original manual delete and download permission behavior still work.

Still not included:

- LandPPT
- PPT to PDF
- video parsing
- AI APIs
- payment
- object storage
- queues
- automatic cleanup
- batch delete

Recommended next stage:

- Stage 8.5: add retention policy dry-run API route tests with cookie sessions, plus optional admin export of dry-run report as CSV.

## Stage 8.5: dry-run route tests and safe CSV export

This stage strengthens the retention dry-run feature. It adds route-level tests and a safe CSV export for admins. It still does not delete files, change lifecycle state, run cron jobs, or perform batch cleanup.

Added API:

- `GET /api/admin/storage/retention/export.csv`

CSV export rules:

- ADMIN required.
- Unauthenticated requests return 401.
- Normal users return 403.
- Export reuses the dry-run report and never deletes files.
- Export does not modify `ToolTaskFile.governanceStatus`.
- Export does not write `deletedAt`.
- Response is `text/csv; charset=utf-8`.
- Response uses `Content-Disposition: attachment`.
- Filename format: `lingxi-retention-dry-run-YYYYMMDD-HHmmssZ.csv`.

CSV fields:

- `generatedAt`
- `fileId`
- `taskId`
- `taskType`
- `taskStatus`
- `kind`
- `safeName`
- `size`
- `governanceStatus`
- `createdAt`
- `ageDays`
- `reasonCode`
- `reasonText`
- `riskLevel`
- `fileExists`
- `wouldDelete`
- `note`

CSV never includes:

- server absolute path
- storage root
- raw storage path
- API Key
- session token
- password
- database connection string
- internal stack trace

CSV injection protection:

- Cells are escaped with standard CSV quoting.
- Quotes are doubled.
- Commas, quotes, and newlines are quoted.
- Cells beginning with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed with `'`.

AuditLog actions:

- `STORAGE_RETENTION_DRY_RUN_VIEWED`
- `STORAGE_RETENTION_DRY_RUN_EXPORTED`

Admin UI:

- `/admin` retention dry-run card now includes `Export CSV`.
- Button is secondary and restrained.
- Helper copy states the export only downloads the preview report and never deletes files.
- Export failure message says no files were deleted.

Route-level tests:

- Dry-run unauthenticated: 401.
- Dry-run normal user: 403.
- Dry-run admin: 200.
- Dry-run response includes `generatedAt`, `summary`, `policy`, `candidates`, and `anomalies`.
- `GET /api/admin/storage` keeps `retentionSummary` and does not leak absolute paths.
- CSV unauthenticated: 401.
- CSV normal user: 403.
- CSV admin: 200.
- CSV headers and `Content-Disposition` are checked.
- CSV injection protection is checked.
- CSV export does not delete physical files.
- CSV export does not mutate DB lifecycle fields.
- CSV export writes audit log.

Commands:

```bash
npx prisma generate
npm run lint
npm run typecheck
npm run test:db
npm run test
npm run build
```

No Prisma migration is required in Stage 8.5 because schema did not change.

Manual checks:

1. Login as admin.
2. Open `/admin`.
3. Generate retention dry-run report.
4. Click Export CSV.
5. Confirm CSV downloads.
6. Confirm CSV contains safe fields only.
7. Confirm CSV contains no absolute path or storage root.
8. Confirm export does not delete files.
9. Confirm export does not change `ToolTaskFile` status or `deletedAt`.
10. Confirm normal user and unauthenticated access fail.

Still not included:

- LandPPT
- PPT to PDF
- video parsing
- AI APIs
- payment
- object storage
- queues
- automatic cleanup
- batch delete
- scheduled tasks

Recommended next stage:

- Stage 9 can add admin-safe retention policy configuration, still with preview-first behavior, before any batch cleanup exists.

## Stage 9: configurable retention policy

This stage moves retention policy values from hardcoded defaults into PostgreSQL. It keeps the same preview-first safety model: policy changes affect dry-run reports and CSV export only. They never delete files, never change `ToolTaskFile` lifecycle state, and never write `deletedAt`.

Added schema:

- `RetentionPolicy`

Default policy:

- `name`: `default`
- SUCCESS output retention: 30 days
- FAILED output retention: 7 days
- tmp retention: 24 hours
- stale PENDING / PROCESSING task threshold: 24 hours
- max dry-run limit: 200
- max CSV export limit: 1000

Allowed ranges:

- `successOutputRetentionDays`: 1-365
- `failedOutputRetentionDays`: 1-180
- `tmpRetentionHours`: 1-168
- `staleProcessingHours`: 1-168
- `maxDryRunLimit`: 10-1000
- `maxExportLimit`: 10-5000

Added APIs:

- `GET /api/admin/storage/retention/policy`
- `PATCH /api/admin/storage/retention/policy`

Security rules:

- ADMIN required.
- Unauthenticated requests return 401.
- Normal users return 403.
- PATCH uses strict number validation.
- Numeric strings, decimals, zero, negative values, and over-limit values are rejected.
- PATCH writes `updatedByUserId`.
- PATCH writes AuditLog action `RETENTION_POLICY_UPDATED`.
- AuditLog metadata only stores safe numeric old/new policy values and changed fields.

Dry-run and CSV behavior:

- `GET /api/admin/storage/retention/dry-run` reads active DB policy.
- `GET /api/admin/storage/retention/export.csv` reads active DB policy.
- `/api/admin/storage` retention summary reads active DB policy.
- If no DB policy exists, backend falls back to safe default values.
- Updating policy can change cleanup candidates in dry-run and CSV export.
- Updating policy does not delete files or mutate file lifecycle state.

Admin UI:

- `/admin` Retention dry-run card includes a compact Retention policy form.
- Fields explain what each number controls.
- Save has loading state.
- Success and failure messages state that no files were deleted.
- No delete or batch delete controls were added.

Commands:

```bash
npx prisma generate
npm run db:migrate -- --name stage9_retention_policy_config
npm run db:generate
npm run db:seed
npm run lint
npm run typecheck
npm run test:db
npm run test
npm run build
```

Manual checks:

1. Login as admin.
2. Open `/admin`.
3. Check retention policy form values.
4. Save valid values.
5. Confirm dry-run policy values update.
6. Confirm CSV export uses the new policy.
7. Try invalid values such as `0`, decimal, negative, and over-limit values.
8. Confirm normal user cannot read or patch policy.
9. Confirm unauthenticated access returns 401.
10. Confirm policy update does not delete files or change `ToolTaskFile` state.

Still not included:

- LandPPT
- PPT to PDF
- video parsing
- AI APIs
- payment
- object storage
- queues
- automatic cleanup
- batch delete
- scheduled tasks

Recommended next stage:

- Stage 9.5 can add route-level coverage for policy UI edge cases or policy change history view. Do not add automatic cleanup until policy preview, audit, rollback thinking, and manual approval flow are mature.

## Stage 9.5: retention policy history and audit filters

This stage adds admin-visible retention policy history. It uses existing `AuditLog` rows, so no Prisma schema change or migration is required.

Added API:

- `GET /api/admin/storage/retention/policy/history`

History source:

- `AuditLog.action = RETENTION_POLICY_UPDATED`
- metadata fields used:
  - `oldPolicy`
  - `newPolicy`
  - `changedFields`
  - `actorEmail`
  - `createdAt`

History API query parameters:

- `page`
- `pageSize`
- `actorEmail`
- `dateFrom`
- `dateTo`

History API security:

- ADMIN required.
- Unauthenticated requests return 401.
- Normal users return 403.
- Results are ordered by `createdAt desc`.
- Page size is capped.
- Invalid date or pagination values return 400.
- Raw metadata is not returned.
- Absolute paths, session tokens, API keys, passwords, and database connection strings are not returned.
- Incomplete metadata falls back to safe default policy values instead of crashing.

AuditLog filter enhancements:

- `GET /api/admin/audit-logs` supports:
  - `action`
  - `actorEmail`
  - `targetType`
  - `dateFrom`
  - `dateTo`
  - `page`
  - `pageSize`
- Retention actions can be filtered:
  - `RETENTION_POLICY_UPDATED`
  - `STORAGE_RETENTION_DRY_RUN_VIEWED`
  - `STORAGE_RETENTION_DRY_RUN_EXPORTED`
- Returned metadata is whitelisted and sanitized.

Admin UI:

- `/admin` Retention policy area now includes Policy history.
- History shows recent actor, time, changed fields, old values, and new values.
- No raw JSON dump is shown.
- Empty, loading, and error states are explicit.
- No delete, batch delete, cron, or cleanup action was added.

Commands:

```bash
npx prisma generate
npm run lint
npm run typecheck
npm run test:db
npm run test
npm run build
```

No migration is required in Stage 9.5 because schema did not change.

Manual checks:

1. Login as admin.
2. Update retention policy in `/admin`.
3. Confirm the policy history list shows the change.
4. Confirm normal user cannot access `/api/admin/storage/retention/policy/history`.
5. Confirm unauthenticated request returns 401.
6. Filter `/api/admin/audit-logs?action=RETENTION_POLICY_UPDATED`.
7. Confirm responses do not contain absolute paths, tokens, API keys, or raw unsafe metadata.

Still not included:

- LandPPT
- PPT to PDF
- video parsing
- AI APIs
- payment
- object storage
- queues
- automatic cleanup
- batch delete
- scheduled tasks

Recommended next stage:

- Stage 10 has replaced the earlier local PDF engine with Gotenberg while keeping the same ToolTask, quota, audit, storage, and protected download boundaries.

## Stage 10: Gotenberg PDF engine

This stage moves Lingxi PDF merge and split processing to Gotenberg. Gotenberg runs as a separate service. Lingxi calls it from the server only; the browser never calls Gotenberg directly.

Added configuration:

```env
GOTENBERG_URL="http://127.0.0.1:3001"
GOTENBERG_TIMEOUT_MS="60000"
GOTENBERG_ENABLED="true"
RUN_GOTENBERG_E2E="false"
```

Baota / local Gotenberg:

```bash
docker run -d \
  --name gotenberg \
  --restart unless-stopped \
  -e CHROMIUM_DENY_PRIVATE_IPS=true \
  -e WEBHOOK_DENY_PRIVATE_IPS=true \
  -p 127.0.0.1:3001:3000 \
  gotenberg/gotenberg:8
```

Health check:

```bash
curl http://127.0.0.1:3001/health
```

Security boundaries:

- Do not use `NEXT_PUBLIC_GOTENBERG_URL`.
- Keep Gotenberg on an internal service address in production.
- Lingxi server validates upload metadata before calling Gotenberg.
- Gotenberg failures mark the related task as `FAILED`.
- Error messages do not expose the internal Gotenberg URL.
- Output still writes to `storage/outputs`.
- Download still goes through `GET /api/tool-tasks/[id]/download`.
- Existing ToolTask, quota, idempotency, UsageRecord, ToolTaskFile, AuditLog, storage governance, and retention policy flows stay in place.

Added API:

- `GET /api/admin/gotenberg/health`

Health API:

- ADMIN required.
- Unauthenticated requests return 401.
- Normal users return 403.
- Response includes enabled/reachable/status/latency.
- Response does not include the configured Gotenberg URL.

PDF behavior:

- `POST /api/pdf/merge` now calls Gotenberg `/forms/pdfengines/merge`.
- `POST /api/pdf/split` now calls Gotenberg `/forms/pdfengines/split`.
- Split uses `splitMode=pages`, `splitSpan=<range>`, and `splitUnify=true`, so current output remains a PDF.
- Existing frontend contract stays the same.
- `pdf-lib` was removed from project dependencies after production and test code stopped using it.

Manual checks:

1. Start Gotenberg Docker.
2. Set `GOTENBERG_URL`, `GOTENBERG_ENABLED=true`, and `GOTENBERG_TIMEOUT_MS`.
3. Login as admin and call `/api/admin/gotenberg/health`.
4. Open `/tools/document`.
5. Test PDF merge with two PDFs.
6. Test PDF split with a range such as `1-2,5`.
7. Stop Gotenberg and confirm PDF actions show a clear failure, with task marked `FAILED`.
8. Confirm output download still uses protected Lingxi download URLs.

Optional real Gotenberg E2E:

```bash
set RUN_GOTENBERG_E2E=true
npm run test:db
```

If `RUN_GOTENBERG_E2E` is not enabled, tests use mocked Gotenberg responses and skip Docker-dependent checks.

Commands:

```bash
npm install
npx prisma generate
npm run lint
npm run typecheck
npm run test:db
npm run test
npm run build
```

No Prisma migration is required in Stage 10 because schema did not change.

Still not included:

- Word to PDF
- Excel to PDF
- PPT to PDF
- HTML to PDF
- URL to PDF
- Markdown to PDF
- image to PDF
- LandPPT
- video parsing
- AI APIs
- payment
- object storage
- queues
- automatic cleanup
- batch delete
- scheduled tasks

## Stage 11: Word / Excel / PPT to PDF via Gotenberg

Stage 11 adds the first Office conversion loop on top of the Gotenberg LibreOffice endpoint.

Implemented:

- Word to PDF: `.doc`, `.docx`
- Excel to PDF: `.xls`, `.xlsx`
- PPT to PDF: `.ppt`, `.pptx`
- New API: `POST /api/document/convert`
- New server helper: `src/lib/gotenberg/office.ts`
- `/tools/document` now has an Office to PDF panel.

The Office conversion path keeps the existing Lingxi business boundary:

- Login required.
- Upload metadata is validated before conversion.
- Gotenberg is called only from the Lingxi server.
- `GOTENBERG_URL` is never exposed to the browser.
- ToolTask is created.
- Quota is deducted with the existing transaction flow.
- UsageRecord is written.
- input/output ToolTaskFile records are written.
- Output PDF is saved in `storage/outputs`.
- Download still uses `GET /api/tool-tasks/[id]/download`.
- AuditLog records start/success/failure events.
- Failed conversion marks ToolTask as `FAILED`.
- Gotenberg errors are sanitized before returning to users.

Environment:

```env
GOTENBERG_URL="http://127.0.0.1:3001"
GOTENBERG_TIMEOUT_MS="60000"
GOTENBERG_ENABLED="true"
```

Baota / Docker:

```bash
docker run -d \
  --name gotenberg \
  --restart unless-stopped \
  -p 127.0.0.1:3001:3000 \
  gotenberg/gotenberg:8
```

Health check:

```bash
curl http://127.0.0.1:3001/health
```

Common issues:

- `Gotenberg service is disabled`: check `GOTENBERG_ENABLED=true`.
- Health is not up: restart the Gotenberg container.
- Conversion fails: verify file format and Gotenberg container logs.
- Unsupported format: this stage only supports Word, Excel, and PPT input. CSV, HTML, URL, Markdown, image to PDF, and reverse PDF conversions are not enabled.
- After changing `.env` in production, restart the Node process with updated environment, for example `pm2 restart <app> --update-env`.

Stage 11 test focus:

- Gotenberg LibreOffice client behavior.
- Office conversion route success/failure.
- Unsupported format rejection.
- quota / ToolTask / UsageRecord / ToolTaskFile / AuditLog persistence.
- Sanitized error output without `127.0.0.1`, `GOTENBERG_URL`, server paths, or stack traces.

Commands:

```bash
npm install
npx prisma generate
npm run lint
npm run typecheck
npm run test:db
npm run test
npm run build
```

No Prisma migration is required in Stage 11 because schema did not change.

Still not included:

- HTML to PDF
- URL to PDF
- Markdown to PDF
- image to PDF
- PDF to Word / Excel / PPT
- OCR
- LandPPT
- video parsing
- AI APIs
- payment
- object storage
- Redis
- queues
- cron jobs
- automatic cleanup

Recommended next stage:

- Add HTML / URL to PDF through Gotenberg, or improve Office conversion result previews and admin task diagnostics.

## Stage 12: HTML / Markdown / Image to PDF via Gotenberg

Stage 12 extends the existing `POST /api/document/convert` route. It does not add a new page or navigation item.

Implemented:

- HTML to PDF: `.html`, `.htm`
- Markdown to PDF: `.md`, `.markdown`
- Image to PDF: `.jpg`, `.jpeg`, `.png`, `.webp`
- Multi-image to one PDF: up to 20 local images per task, preserving user-selected order; each image becomes one PDF page.
- New helpers:
  - `src/lib/gotenberg/html.ts`
  - `src/lib/gotenberg/markdown.ts`
  - `src/lib/gotenberg/images.ts`
- `/tools/document` now exposes HTML / Markdown / image conversion options in the existing document conversion panel.

Security boundaries:

- URL to PDF is not supported in this stage.
- Remote webpage rendering is not supported.
- The server never fetches a user-submitted URL.
- HTML conversion only uses uploaded local HTML files.
- Uploaded HTML has scripts, event handlers, and external resource URLs stripped before Chromium conversion.
- Markdown is converted to escaped safe HTML before conversion.
- Image conversion only uses uploaded local image bytes and embeds them as data URIs inside generated HTML.
- Multi-image conversion creates one ToolTask, one output PDF, and one protected download link.
- Image batches are limited by count and total size to avoid oversized conversion jobs.
- Gotenberg is still server-only. Do not use `NEXT_PUBLIC_GOTENBERG_URL`.
- Browser responses must not expose `GOTENBERG_URL`, `127.0.0.1`, local storage paths, or internal stack traces.

Business loop:

- Login required.
- Upload metadata validation remains enabled.
- ToolTask is created.
- Quota is deducted with the existing transaction flow.
- UsageRecord is written.
- ToolTaskFile input/output records are written.
- Output PDF is saved in `storage/outputs`.
- Download still uses `GET /api/tool-tasks/[id]/download`.
- AuditLog records start/success/failure.
- Failed conversion marks ToolTask as `FAILED`.

Environment:

```env
GOTENBERG_URL="http://127.0.0.1:3001"
GOTENBERG_TIMEOUT_MS="60000"
GOTENBERG_ENABLED="true"
```

Baota / Docker:

```bash
docker run -d \
  --name gotenberg \
  --restart unless-stopped \
  -p 127.0.0.1:3001:3000 \
  gotenberg/gotenberg:8
```

Health check:

```bash
curl http://127.0.0.1:3001/health
```

Common issues:

- `Gotenberg service is disabled`: check `GOTENBERG_ENABLED=true`.
- Health is not up: restart the Gotenberg container.
- Conversion fails: verify file format and Gotenberg container logs.
- File format unsupported: this stage only supports uploaded HTML, Markdown, JPG, PNG, and WebP.
- URL to PDF requires SSRF protection and a hardened Gotenberg deployment.
- After changing `.env` in production, restart Node with updated environment, for example `pm2 restart <app> --update-env`.

Test focus:

- Gotenberg Chromium HTML endpoint behavior.
- Single-image and multi-image PDF generation.
- HTML / Markdown / image conversion route success/failure.
- Unsupported format rejection.
- No server-side URL fetching for uploaded content.
- sanitized Markdown / HTML behavior.
- quota / ToolTask / UsageRecord / ToolTaskFile / AuditLog persistence.
- sanitized error output without `127.0.0.1`, `localhost`, `GOTENBERG_URL`, server paths, or stack traces.

Commands:

```bash
npm install
npx prisma generate
npm run lint
npm run typecheck
npm run test:db
npm run test
npm run build
```

No Prisma migration is required in Stage 12 because schema did not change.

Still not included:
- remote image URL conversion
- PDF to Word / Excel / PPT
- OCR
- LandPPT
- video parsing
- AI APIs
- payment
- object storage
- Redis
- queues
- cron jobs
- automatic cleanup

Recommended next stage:

- Stage 13.5 can add optional URL conversion observability, but it should not add batch conversion or authenticated-page conversion yet.

## Stage 13: URL to PDF with SSRF Protection

Stage 13 adds a guarded URL to PDF flow on `/tools/document` and `POST /api/pdf/from-url`.

Scope:

- Accept one public `http` or `https` URL.
- Accept only `orientation` (`portrait` / `landscape`) and `printBackground`.
- Convert through server-side Gotenberg `/forms/chromium/convert/url`.
- Save output under `storage/outputs`.
- Continue using ToolTask, quota, UsageRecord, ToolTaskFile, AuditLog, retention policy, and protected download.
- No browser-side request to the user URL.
- No cookies, Authorization headers, proxy settings, custom headers, webhooks, or TLS bypass options.

Application SSRF checks:

- URL parsed with WHATWG `new URL()`.
- Max URL length: 2048 characters.
- Only `http:` and `https:` protocols.
- No username or password.
- Fragments are removed before conversion.
- Only default ports 80 / 443 are accepted.
- `localhost`, `*.localhost`, Docker service names, database/cache service names, and known internal host aliases are blocked.
- Literal and DNS-resolved IPv4/IPv6 addresses are checked.
- All DNS answers are checked, not only the first one.
- Private, loopback, link-local, multicast, unspecified, metadata, documentation, carrier NAT, and IPv4-mapped IPv6 internal ranges are blocked.
- DNS failures or empty DNS results are rejected.
- Frontend and API errors do not expose DNS details, private IPs, Gotenberg URL, Docker network names, or server paths.

Gotenberg hardening requirement:

- Gotenberg must remain backend-only. Do not expose port `3000` / `3001` to public users.
- Recommended binding:

```bash
docker run -d \
  --name gotenberg \
  --restart unless-stopped \
  -p 127.0.0.1:3001:3000 \
  gotenberg/gotenberg:8
```

- Check health:

```bash
curl http://127.0.0.1:3001/health
```

- Check container version before production rollout:

```bash
docker exec gotenberg gotenberg --version
```

- Recommended Gotenberg version: `8.32.0` or newer.
- Do not configure `CHROMIUM_PROXY_SERVER`.
- Do not configure `CHROMIUM_HOST_RESOLVER_RULES`.
- Gotenberg outbound URL filtering must block loopback, private, link-local, metadata, multicast, and unspecified targets. Application-level checks alone cannot fully stop DNS rebinding or redirect-to-private attacks because Gotenberg performs the final navigation.

Production validation before enabling URL to PDF:

- `http://localhost`
- `http://127.0.0.1`
- `http://169.254.169.254`
- `http://192.168.1.1`
- `http://[::1]`
- A public URL redirecting to an internal address
- A public URL whose DNS returns both public and private addresses

Commands:

```bash
npx prisma generate
npm run lint
npm run typecheck
npm run test:db
npm run test
npm run build
```

No Prisma migration is required for Stage 13 because schema did not change.

## Stage 13.5: Admin User Governance

Stage 13.5 keeps user management under `/admin/users` and adds server-side governance without new navigation or schema changes.

- `ADMIN` accounts bypass quota checks across current tool entry points. Their `ToolTask` and `UsageRecord` remain recorded with `costQuota: 0`; stored quota is unchanged.
- Admin users can increase, decrease, or set another user's current quota through protected quota API. Values are bounded integers; decrease cannot exceed current balance.
- Admin users can promote/demote roles and enable/disable users. Self demotion/disable is blocked. Demoting or disabling the final active admin is blocked inside the same serializable transaction.
- Disabled accounts are rejected at login and existing sessions resolve to no current user, so protected routes no longer accept them.
- Every quota, role, and status mutation writes an `AuditLog` inside the same transaction. No password, session token, or cookie is logged.

Admin APIs:

- `PATCH /api/admin/users/[id]/quota`
- `PATCH /api/admin/users/[id]/role`
- `PATCH /api/admin/users/[id]/status`

Deploy checks:

```bash
npx prisma generate
npm run lint
npm run typecheck
npm run test
npm run test:db
npm run build
pm2 restart lingxi --update-env
```

No Prisma migration or seed is required for Stage 13.5.
