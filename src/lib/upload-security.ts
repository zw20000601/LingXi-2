export const uploadMaxSizeBytes = 20 * 1024 * 1024;

export const allowedUploadExtensions = new Set([
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "pdf",
  "html",
  "htm",
  "md",
  "markdown",
  "txt",
  "png",
  "jpg",
  "jpeg",
  "webp",
]);

export const dangerousUploadExtensions = new Set([
  "exe",
  "bat",
  "cmd",
  "sh",
  "ps1",
  "js",
  "mjs",
  "vbs",
  "scr",
  "jar",
  "msi",
  "dll",
  "php",
  "asp",
  "aspx",
  "jsp",
  "py",
  "rb",
  "pl",
  "com",
]);

const allowedMimePrefixes = ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/html", "text/plain"];
const allowedExactMimes = new Set([
  "text/markdown",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export function sanitizeFileName(name: string) {
  return name
    .normalize("NFKC")
    .replace(/[^\w.\-\u4e00-\u9fa5]/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, 120);
}

export function getFileExtension(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return ext === name ? "" : ext;
}

export function isAllowedMimeType(type: string) {
  return allowedExactMimes.has(type) || allowedMimePrefixes.includes(type);
}

export function validateUploadMetadata(input: { name: string; size: number; type: string }) {
  const extension = getFileExtension(input.name);
  if (!extension) return { ok: false as const, code: "FILE_EXTENSION_REQUIRED", message: "文件缺少扩展名", extension };
  if (dangerousUploadExtensions.has(extension)) return { ok: false as const, code: "DANGEROUS_FILE_TYPE", message: "该文件类型存在安全风险，已拒绝上传", extension };
  if (!allowedUploadExtensions.has(extension)) return { ok: false as const, code: "FILE_TYPE_NOT_ALLOWED", message: "暂不支持该文件类型", extension };
  if (input.size > uploadMaxSizeBytes) return { ok: false as const, code: "FILE_TOO_LARGE", message: "文件超过 20MB 限制", extension };
  if (input.type && !isAllowedMimeType(input.type)) return { ok: false as const, code: "MIME_TYPE_NOT_ALLOWED", message: "文件 MIME 类型不在允许范围内", extension };
  return {
    ok: true as const,
    extension,
    safeName: `${Date.now()}-${sanitizeFileName(input.name)}`,
  };
}
