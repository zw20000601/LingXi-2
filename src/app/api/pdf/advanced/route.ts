import { prisma } from "@/lib/db";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { getRequestId, logEvent } from "@/lib/logger";
import { requireUser } from "@/lib/permissions";
import { createPdfTask, getIdempotencyKey, saveTaskInputFile, saveTaskOutputFile, validatePdfFile } from "@/lib/pdf/api";
import { parsePageRangeSyntax } from "@/lib/pdf/page-range";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { fail, ok } from "@/lib/response";
import { addTextWatermarkWithStirling, compressPdfWithStirling, rotatePdfWithStirling, type WatermarkPosition } from "@/lib/stirling/pdf";
import { getSafeStirlingErrorMessage } from "@/lib/stirling/errors";

export const dynamic = "force-dynamic";

const operationConfig = {
  compress: { taskName: "PDF compress", toolName: "PDF compress", action: "PDF_COMPRESS", outputName: "compressed.pdf" },
  rotate: { taskName: "PDF rotate", toolName: "PDF rotate", action: "PDF_ROTATE", outputName: "rotated.pdf" },
  watermark: { taskName: "PDF watermark", toolName: "PDF watermark", action: "PDF_WATERMARK", outputName: "watermarked.pdf" },
} as const;

type Operation = keyof typeof operationConfig;

const watermarkPositions = new Set<WatermarkPosition>([
  "TOP_LEFT", "TOP_CENTER", "TOP_RIGHT", "CENTER", "BOTTOM_LEFT", "BOTTOM_CENTER", "BOTTOM_RIGHT",
]);

function parseOperation(value: FormDataEntryValue | null): Operation {
  if (value === "compress" || value === "rotate" || value === "watermark") return value;
  throw new Error("PDF_OPERATION_NOT_SUPPORTED");
}

function parseAngle(value: FormDataEntryValue | null): 90 | 180 | 270 {
  if (value === "90") return 90;
  if (value === "180") return 180;
  if (value === "270") return 270;
  throw new Error("PDF_ROTATE_ANGLE_INVALID");
}

function parseWatermark(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.trim()) throw new Error("PDF_WATERMARK_TEXT_REQUIRED");
  const text = value.trim();
  if (text.length > 100) throw new Error("PDF_WATERMARK_TEXT_TOO_LONG");
  return text;
}

function parseOpacity(value: FormDataEntryValue | null) {
  if (value === null || value === "") return 0.35;
  const opacity = Number(value);
  if (!Number.isFinite(opacity) || opacity < 0.1 || opacity > 1) throw new Error("PDF_WATERMARK_OPACITY_INVALID");
  return opacity;
}

function parsePosition(value: FormDataEntryValue | null): WatermarkPosition {
  const position = value ?? "CENTER";
  if (typeof position !== "string" || !watermarkPositions.has(position as WatermarkPosition)) {
    throw new Error("PDF_WATERMARK_POSITION_INVALID");
  }
  return position as WatermarkPosition;
}

function getSafeMessage(rawMessage: string, error: unknown) {
  if (rawMessage === "PDF_OPERATION_NOT_SUPPORTED") return "暂不支持该 PDF 操作";
  if (rawMessage === "PDF_ROTATE_ANGLE_INVALID") return "旋转角度仅支持 90、180 或 270 度";
  if (rawMessage === "PDF_WATERMARK_TEXT_REQUIRED") return "请输入水印文字";
  if (rawMessage === "PDF_WATERMARK_TEXT_TOO_LONG") return "水印文字不能超过 100 个字符";
  if (rawMessage === "PDF_WATERMARK_OPACITY_INVALID") return "水印透明度必须在 0.1 到 1 之间";
  if (rawMessage === "PDF_WATERMARK_POSITION_INVALID") return "水印位置不符合要求";
  if (rawMessage === "PDF_PAGE_RANGE_INVALID") return "页码范围格式不正确";
  return getSafeStirlingErrorMessage(error);
}

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  const requestId = getRequestId(request);
  const startedAt = Date.now();
  let taskId: string | undefined;
  let userContext: { id: string; email: string } | undefined;
  let operation: Operation = "compress";

  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    userContext = { id: user.id, email: user.email };

    const limited = await checkRateLimit({ key: `pdf-advanced:${user.id}`, limit: 30, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;

    const formData = await request.formData();
    operation = parseOperation(formData.get("operation"));
    const details = operationConfig[operation];
    const idempotencyKey = getIdempotencyKey(request, formData);
    const file = formData.get("file");
    if (!idempotencyKey) return fail("缺少幂等请求标识", 400, "IDEMPOTENCY_KEY_REQUIRED");
    if (!(file instanceof File)) return fail("请选择 PDF 文件", 400, "PDF_FILE_REQUIRED");
    await validatePdfFile(file);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const angle = operation === "rotate" ? parseAngle(formData.get("angle")) : undefined;
    const rangeValue = operation === "rotate" ? formData.get("range") : null;
    const rawRange = typeof rangeValue === "string" ? rangeValue.trim() : "";
    const pageNumbers = rawRange ? parsePageRangeSyntax(rawRange) && rawRange : undefined;
    const watermarkText = operation === "watermark" ? parseWatermark(formData.get("text")) : undefined;
    const opacity = operation === "watermark" ? parseOpacity(formData.get("opacity")) : undefined;
    const position = operation === "watermark" ? parsePosition(formData.get("position")) : undefined;

    const created = await createPdfTask({ userId: user.id, taskName: details.taskName, idempotencyKey });
    taskId = created.task.id;
    logEvent("INFO", "task.created", { requestId, userId: user.id, taskId, toolType: details.action });
    if (created.duplicate) {
      await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: `${details.action}_DUPLICATE_RETURNED`, targetType: "ToolTask", targetId: taskId, ...meta });
      return ok({ task: { ...created.task, downloadUrl: created.task.status === "SUCCESS" ? `/api/tool-tasks/${taskId}/download` : null }, quota: created.quota, duplicate: true });
    }

    await prisma.toolTask.update({ where: { id: taskId }, data: { status: "PROCESSING" } });
    logEvent("INFO", "conversion.started", { requestId, taskId, toolType: details.action, startTime: new Date(startedAt).toISOString() });
    await writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: `${details.action}_STARTED`,
      targetType: "ToolTask",
      targetId: taskId,
      ...meta,
      metadata: { angle, pageRange: pageNumbers, watermark: operation === "watermark" ? { length: watermarkText?.length, opacity, position } : undefined },
    });
    await saveTaskInputFile({ taskId, userId: user.id, file, bytes });

    const input = { name: "input.pdf", bytes };
    const output = operation === "compress"
      ? await compressPdfWithStirling(input)
      : operation === "rotate"
        ? await rotatePdfWithStirling({ file: input, angle: angle!, pageNumbers })
        : await addTextWatermarkWithStirling({ file: input, text: watermarkText!, opacity: opacity!, position: position! });

    await saveTaskOutputFile({ taskId, userId: user.id, originalName: details.outputName, bytes: output });
    await prisma.usageRecord.create({
      data: { userId: user.id, taskId, toolType: "PDF", toolName: details.toolName, costQuota: created.task.costQuota, status: "SUCCESS", message: `${details.toolName} succeeded` },
    });
    const task = await prisma.toolTask.findUniqueOrThrow({ where: { id: taskId } });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: `${details.action}_SUCCESS`, targetType: "ToolTask", targetId: taskId, ...meta });
    logEvent("INFO", "conversion.succeeded", { requestId, taskId, toolType: details.action, durationMs: Date.now() - startedAt });
    return ok({ task: { ...task, downloadUrl: `/api/tool-tasks/${task.id}/download` }, quota: created.quota, downloadUrl: `/api/tool-tasks/${task.id}/download` });
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : "PDF advanced processing failed";
    const details = operationConfig[operation];
    const message = getSafeMessage(rawMessage, error);
    logEvent("ERROR", "conversion.failed", { requestId, taskId, toolType: details.action, errorCode: rawMessage === "QUOTA_NOT_ENOUGH" ? "QUOTA_NOT_ENOUGH" : `${details.action}_FAILED` });

    if (taskId) {
      await prisma.toolTask.update({ where: { id: taskId }, data: { status: "FAILED", errorMessage: message } }).catch(() => null);
      const task = await prisma.toolTask.findUnique({ where: { id: taskId } }).catch(() => null);
      if (task) {
        await prisma.usageRecord.create({ data: { userId: task.userId, taskId, toolType: "PDF", toolName: details.toolName, costQuota: task.costQuota, status: "FAILED", message } }).catch(() => null);
      }
      await writeAuditLog({ actorUserId: userContext?.id, actorEmail: userContext?.email, action: `${details.action}_FAILED`, targetType: "ToolTask", targetId: taskId, ...meta, metadata: { code: rawMessage } }).catch(() => null);
    }
    if (rawMessage === "QUOTA_NOT_ENOUGH") return fail("可用额度不足，请前往个人中心补充额度", 402, "QUOTA_NOT_ENOUGH");
    return fail(message, 400, `${details.action}_FAILED`);
  }
}
