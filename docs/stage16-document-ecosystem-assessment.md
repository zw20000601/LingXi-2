# 第 16 阶段：文档工具可行性记录

## 已落地

- PDF 页面提取：复用 Gotenberg PDF Engines 的 `split` 路由，支持单页、多页和范围。
- PDF 删除页面：先通过 Gotenberg metadata 路由读取页数，校验待删页码，再提取剩余页面生成新的 PDF。
- 两项能力均走既有登录、上传校验、ToolTask、额度、ToolTaskFile、UsageRecord、AuditLog、storage/outputs 和受保护下载闭环。

## 当前不落地的能力

| 能力 | 结论 | 原因 |
| --- | --- | --- |
| PDF 压缩 | 暂不实现 | Gotenberg 的压缩参数属于 LibreOffice 源文档转 PDF，不适用于已有 PDF。将 PDF 转栅格再生成会损失文本与矢量质量。 |
| PDF 页面旋转 | 暂不实现 | 当前 Gotenberg PDF Engines 路由未提供逐页旋转 API。 |
| JPG/PNG 互转、图片压缩 | 暂不实现 | Gotenberg Chromium 路由可将图片生成 PDF，但不提供通用图像转码。引入 Sharp/ImageMagick 会增加原生二进制和宝塔部署维护风险，需要单独验收。 |
| PDF 转 Word/Excel/PPT | 暂不实现 | Gotenberg/LibreOffice 强项是 Office 到 PDF，不保证 PDF 反向还原版式。开源解析通常只能提取文本或表格，不能承诺可编辑还原。 |

## PDF 到 Office 调研结论

- 纯开源路线：`pdftotext`、Tabula/Camelot 等适合文本或表格提取，不适合通用、保真、可编辑的 Word/Excel/PPT 还原。
- 商用服务路线：Adobe PDF Services、Aspose、CloudConvert 等可提供更完整的转换能力，但涉及按量成本、隐私数据出境、密钥治理和供应商 SLA。
- 当前建议：不在 LingXi 现有 Gotenberg 容器中勉强实现。待确定数据合规、成本和样本验收标准后，单独作为后续阶段设计。

## Gotenberg 依据

Gotenberg 官方文档确认 PDF Engines 提供 PDF `merge`、`split`、metadata read、flatten、encrypt 和 embed 路由；页面范围 split 依赖引擎，应用侧因此必须先做范围校验。Gotenberg 文档中的压缩选项属于 LibreOffice 文档转 PDF，而不是已有 PDF 的压缩。

参考：[Gotenberg Routes](https://gotenberg.dev/docs/routes)。
