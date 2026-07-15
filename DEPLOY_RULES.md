# LingXi 宝塔更新规则

## 一、基本路径与包名

- 本地项目：`F:/LingXi`
- 服务器项目：`/www/wwwroot/lingxi`
- 更新包命名：`lingxi-update-YYYYMMDD-HHMM.zip`
- 更新包必须生成在：`F:/LingXi`
- ZIP 根目录必须直接是项目内容，不得额外套一层 `LingXi`、`_deploy_temp` 或其他目录。

正确结构示例：

```text
lingxi-update-20260711-1649.zip
├─ src
├─ prisma
├─ tests
├─ docs
├─ package.json
├─ package-lock.json
├─ DEPLOY_NOTES.md
└─ DEPLOY_RULES.md
```

---

## 二、Codex 每次打包时必须直接完成的流程

当用户要求“按部署规则打包”时，Codex 必须自行完成以下工作，不得只提供命令，也不得要求用户手动打包：

1. 阅读本文件 `DEPLOY_RULES.md`。
2. 检查当前项目完整目录结构。
3. 检查本轮实际新增、修改和删除的文件。
4. 确认本轮新增的源码、配置、测试、文档和 migration 不会遗漏。
5. 根据本轮真实修改更新 `DEPLOY_NOTES.md`。
6. 实际执行：
   ```bash
   npm run lint
   npm run typecheck
   npm run test
   npm run build
   ```
7. 四项检查全部通过后，直接生成最终 ZIP。
8. 实际检查 ZIP 内部结构和内容。
9. 若发现遗漏文件、敏感文件或目录结构错误，必须重新打包，直到符合规则。
10. 最终回复中必须给出 ZIP 文件名、完整路径、文件大小、检查结果以及是否可以直接上传宝塔。

任何检查失败时：

- 不得生成或保留不合格 ZIP。
- 必须明确说明失败步骤和真实错误。
- 不得虚构“已通过”或“已打包成功”。

---

## 三、打包策略

采用：

> 默认包含项目文件，明确排除敏感、运行、缓存和临时内容。

不再使用容易遗漏新增文件的固定白名单。

Codex 每次打包前必须结合：

- 当前项目完整目录
- 本轮代码变更
- 构建与测试配置
- Prisma migration
- 新增文档和脚本

判断应包含的内容。

不能只打包本轮修改的几个文件，也不能只沿用旧的固定文件清单。

---

## 四、应当包含的内容

以下内容在项目中真实存在时，应进入更新包：

### 1. 源码和数据库

- `src`
- `prisma`
- `prisma/migrations`
- `public`
- `tests`
- `docs`

### 2. 项目依赖和构建配置

- `package.json`
- `package-lock.json`
- `next.config.mjs`
- `next-env.d.ts`
- `tailwind.config.ts`
- `tsconfig.json`
- `postcss.config.mjs`
- `.eslintrc.json`
- `vitest.config.ts`

### 3. 环境变量示例

允许包含：

- `.env.example`
- `.env.test.example`
- 其他明确以 `.example` 结尾的环境变量模板

### 4. 项目文档和正式脚本

- `README.md`
- `DEPLOY_NOTES.md`
- `DEPLOY_RULES.md`
- 当前项目正式使用的其他脚本、配置和文档

### 5. 后续新增文件

项目后续新增的正常源码目录、配置文件、测试文件、文档、声明文件或正式脚本，只要不属于排除范围，默认应进入更新包。

---

## 五、明确禁止包含的内容

### 1. 依赖、构建产物和缓存

- `node_modules`
- `.next`
- `coverage`
- `out`
- `dist`
- `build`
- `tsconfig.tsbuildinfo`
- `.turbo`
- `.cache`

若未来某个同名目录实际属于正式源码，必须先检查用途，不能机械误删。

### 2. 真实环境变量

必须精确排除：

- `.env`
- `.env.local`
- `.env.production`
- `.env.production.local`
- `.env.development`
- `.env.development.local`
- `.env.test`
- `.env.test.local`

不得使用过宽的 `.env*` 或 `.env.test*` 排除规则，以免错误排除：

- `.env.example`
- `.env.test.example`

### 3. 服务器运行数据

- `storage`
- `uploads`
- `logs`
- `tmp`
- `temp`

重点保护：

- 本地 `F:/LingXi/storage`
- 服务器 `/www/wwwroot/lingxi/storage`
- 服务器 `/www/wwwroot/lingxi/.env`

不得删除、清空或覆盖它们。

### 4. Git 和本地开发工具

- `.git`
- `.playwright-mcp`
- `.vscode`
- `.idea`

`.github` 若包含正式 CI 配置，应保留，不得无理由整体排除。

### 5. 日志、临时文件和备份文件

- `*.log`
- `*.tmp`
- `*.temp`
- `*.bak`
- `*.old`
- `*.swp`
- `*.swo`
- `npm-debug.log*`
- `yarn-debug.log*`
- `yarn-error.log*`
- `pnpm-debug.log*`

### 6. 历史压缩包

- `*.zip`
- `*.rar`
- `*.7z`

不得把以前生成的更新包再次打进新更新包。

### 7. 项目根目录开发截图

例如：

- `lingxi-stage*.png`
- `lingxi-*-current.png`
- `screenshot*.png`
- `screenshot*.jpg`
- `screenshot*.jpeg`
- `screenshot*.webp`

但不得全局排除图片扩展名：

- `public` 中的正式网站资源必须保留。
- `src` 中被代码引用的正式资源必须保留。

### 8. 打包临时目录

例如：

- `_deploy_temp`
- `_deploy_package`
- `deploy-temp`

打包完成或失败后都应清理。

---

## 六、打包前检查

必须依次实际执行：

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

规则：

- 任意一项失败，立即停止打包。
- 不得跳过失败项。
- 不得为了通过检查而篡改测试预期。
- 不得生成或保留不合格 ZIP。
- 必须保留并报告真实错误输出。
- 只有四项全部通过，才能生成更新包。

如果项目已配置可靠的自动打包命令，例如：

```bash
npm run deploy:package
```

Codex 可以直接调用，但必须由 Codex 自己实际执行，不能要求用户执行。

若该命令不存在，Codex应使用当前环境中可靠的压缩方式直接完成打包，不得因此把工作交给用户。

---

## 七、DEPLOY_NOTES.md 规则

每次打包前必须更新 `DEPLOY_NOTES.md`，内容必须与本轮真实改动一致，至少写明：

- 更新时间
- 本轮修改内容
- 本轮新增和修改的主要文件
- 是否修改业务代码
- `prisma/schema.prisma` 是否变化
- 是否新增 migration
- 是否需要新增或修改服务器环境变量
- 宝塔部署步骤
- 部署注意事项
- 必要的回滚说明

不得覆盖为与本轮无关的旧说明，也不得虚构不存在的修改。

---

## 八、Prisma 规则

若 `prisma/schema.prisma` 发生变化：

1. 必须确认对应 migration 已生成。
2. 必须完整打包 `prisma/migrations`。
3. 最终说明中必须列出 schema 和 migration 状态。

正式服务器只允许执行：

```bash
npx prisma generate
npx prisma migrate deploy
```

正式服务器禁止执行：

```bash
npx prisma migrate reset
npx prisma db push
```

数据库 migration 回滚必须单独评估，不能通过 `migrate reset` 处理。

---

## 九、ZIP 生成后的强制验收

生成 ZIP 后，Codex 必须实际检查。

### 必须确认

- ZIP 根目录直接包含项目文件。
- 没有额外的 `LingXi`、`_deploy_temp` 或其他外层目录。
- 包含本轮所有新增和修改的必要文件。
- 包含 `src`。
- 包含 `prisma`。
- 包含 `prisma/migrations`。
- 包含 `package.json`。
- 包含 `package-lock.json`。
- 包含 `DEPLOY_NOTES.md`。
- 包含 `DEPLOY_RULES.md`。
- 本地存在 `tests`、`docs`、`public` 时，ZIP 中也必须存在。
- 本地存在必要配置文件时，ZIP 中也必须存在。

### 必须确认不存在

- `node_modules`
- `.next`
- `.env`
- `.env.local`
- `.env.production`
- `.env.test`
- `storage`
- `.git`
- `.playwright-mcp`
- `tsconfig.tsbuildinfo`
- 历史 ZIP
- 临时打包目录
- 项目根目录开发截图

若验收失败：

1. 删除不合格 ZIP。
2. 修复打包内容或方式。
3. 重新生成。
4. 再次验收。
5. 直到合格为止。

---

## 十、服务器更新方式

将 Codex 生成的 ZIP 上传并解压到：

```text
/www/wwwroot/lingxi
```

解压前必须确认服务器中以下内容仍然存在：

```text
/www/wwwroot/lingxi/.env
/www/wwwroot/lingxi/storage
```

不要先删除整个 `/www/wwwroot/lingxi` 项目目录。

更新包本身不包含 `.env` 和 `storage`，正常覆盖程序文件时不得影响它们。

### 默认更新流程

正常更新不重复执行 `npm ci`，避免宝塔环境在每次全量覆盖后重新安装依赖导致卡住：

```bash
cd /www/wwwroot/lingxi
npx prisma generate
npm run build
pm2 restart lingxi --update-env
pm2 save
```

如果本次更新包包含新的 Prisma migration，在 `npx prisma generate` 前或后执行：

```bash
npx prisma migrate deploy
```

### 依赖变化时才安装

只有满足以下任一条件时，才在默认流程前执行 `npm ci`：

- `package.json` 发生变化。
- `package-lock.json` 发生变化。
- 服务器上的 `node_modules` 不存在。
- 服务器上的 `node_modules/.bin/next` 不存在。
- 已确认依赖安装异常，需要重新安装。

满足条件时执行：

```bash
cd /www/wwwroot/lingxi
npm ci
```

依赖安装完成后，再继续执行默认更新流程。不得因为普通源码更新而重复执行 `npm ci`。

部署后检查：

```bash
pm2 status
pm2 logs lingxi --lines 50
curl -I http://127.0.0.1:3000
```

---

## 十一、回滚和保护

更新前建议：

- 备份服务器当前代码。
- 单独备份服务器 `.env`。
- 确认 `storage` 未被删除或覆盖。
- 保留上一份可正常运行的更新包或代码副本。

如果新版本启动失败：

1. 恢复上一份代码。
2. 保留服务器 `.env` 和 `storage`。
3. 仅在依赖变化、依赖目录缺失或依赖安装异常时重新执行 `npm ci`；随后执行 `npm run build` 和 PM2 重启。
4. 数据库 migration 回滚单独评估，不得使用 `migrate reset`。

---

## 十二、Codex 最终回复要求

每次打包完成后，Codex 必须明确报告：

- 四项检查结果
- ZIP 文件名
- ZIP 完整路径
- ZIP 文件大小
- ZIP 是否包含本轮新增和修改文件
- `prisma/migrations` 是否完整包含
- 是否排除 `.env`
- 是否排除 `storage`
- 是否排除 `node_modules`
- 是否排除 `.next`
- 是否排除历史 ZIP
- 是否存在额外外层目录
- 是否可以直接上传宝塔
- 是否需要用户手动打包

正常完成时最后必须明确写：

```text
是否需要用户手动打包：不需要
```
