import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { fail, ok } from "@/lib/response";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { splitPdfByRange } from "@/lib/pdf/split";
import { formatPageRange, getRemainingPages, parsePageRange, parsePageRangeSyntax } from "@/lib/pdf/page-range";
import { createPdfTask, getIdempotencyKey, saveTaskInputFile, saveTaskOutputFile, validatePdfFile } from "@/lib/pdf/api";
import { getSafeGotenbergErrorMessage } from "@/lib/gotenberg/errors";
import { getRequestId, logEvent } from "@/lib/logger";
import { getPdfPageCountWithGotenberg } from "@/lib/gotenberg/pdf";

export const dynamic = "force-dynamic";

const operationConfig = {
  split: { taskName: "PDF split", toolName: "PDF split", action: "PDF_SPLIT", outputName: "split" },
  extract: { taskName: "PDF page extract", toolName: "PDF page extract", action: "PDF_PAGE_EXTRACT", outputName: "extracted-pages" },
  delete: { taskName: "PDF page delete", toolName: "PDF page delete", action: "PDF_PAGE_DELETE", outputName: "pages-removed" },
} as const;

type PdfOperation = keyof typeof operationConfig;

function getOperation(value: FormDataEntryValue | null): PdfOperation {
  if (!value || value === "split") return "split";
  if (value === "extract" || value === "delete") return value;
  throw new Error("PDF_OPERATION_NOT_SUPPORTED");
}

function getSafePdfOperationMessage(rawMessage: string, error: unknown) {
  if (rawMessage === "PDF_DELETE_ALL_PAGES") return "不能删除 PDF 的全部页面";
  if (rawMessage === "PDF_PAGE_COUNT_UNAVAILABLE") return "无法读取 PDF 页数，请确认文件有效后重试";
  if (rawMessage === "PDF_OPERATION_NOT_SUPPORTED") return "暂不支持该 PDF 操作";
  if (rawMessage.includes("Page number cannot exceed")) return "页码超过 PDF 实际页数";
  return getSafeGotenbergErrorMessage(error);
}

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  const requestId = getRequestId(request);
  const startedAt = Date.now();
  let taskId: string | undefined;
  let userContext: { id: string; email: string } | undefined;
  let operation: PdfOperation = "split";

  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    userContext = { id: user.id, email: user.email };

    const limited = await checkRateLimit({ key: `pdf-split:${user.id}`, limit: 30, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;

    const formData = await request.formData();
    const file = formData.get("file");
    const mode = formData.get("mode");
    const range = formData.get("range");
    operation = getOperation(formData.get("operation"));
    const operationDetails = operationConfig[operation];
    const idempotencyKey = getIdempotencyKey(request, formData);
    if (!idempotencyKey) return fail("Missing idempotency key", 400, "IDEMPOTENCY_KEY_REQUIRED");
    if (!(file instanceof File)) return fail("Please choose a PDF file", 400, "PDF_FILE_REQUIRED");
    if (mode !== "range") return fail("Only page range split is supported in this phase", 400, "PDF_SPLIT_RANGE_ONLY");
    if (typeof range !== "string") return fail("Please enter page range", 400, "PDF_RANGE_REQUIRED");

    await validatePdfFile(file);
    const parsedPages = parsePageRangeSyntax(range);
    const buffer = new Uint8Array(await file.arrayBuffer());
    let pageNumbers = parsedPages;
    let outputRange = range;
    if (operation !== "split") {
      const pageCount = await getPdfPageCountWithGotenberg({ name: "input.pdf", bytes: buffer });
      const validatedPages = parsePageRange(range, pageCount);
      pageNumbers = operation === "delete" ? getRemainingPages(pageCount, validatedPages) : validatedPages;
      outputRange = formatPageRange(pageNumbers);
    }

    const created = await createPdfTask({ userId: user.id, taskName: `${operationDetails.taskName} ${range}`, idempotencyKey });
    taskId = created.task.id;
    logEvent("INFO", "task.created", { requestId, userId: user.id, taskId, toolType: operationDetails.action });
    if (created.duplicate) {
      await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: `${operationDetails.action}_DUPLICATE_RETURNED`, targetType: "ToolTask", targetId: taskId, ...meta });
      return ok({ task: { ...created.task, downloadUrl: created.task.status === "SUCCESS" ? `/api/tool-tasks/${created.task.id}/download` : null }, quota: created.quota, duplicate: true });
    }

    await prisma.toolTask.update({ where: { id: taskId }, data: { status: "PROCESSING" } });
    logEvent("INFO", "conversion.started", { requestId, taskId, toolType: operationDetails.action, startTime: new Date(startedAt).toISOString() });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: `${operationDetails.action}_STARTED`, targetType: "ToolTask", targetId: taskId, ...meta, metadata: { range, outputRange, pages: pageNumbers } });
    await saveTaskInputFile({ taskId, userId: user.id, file, bytes: buffer });
    const split = await splitPdfByRange(buffer, outputRange);
    await saveTaskOutputFile({ taskId, userId: user.id, originalName: `${operationDetails.outputName}-${range}.pdf`, bytes: split.bytes });
    await prisma.usageRecord.create({
      data: {
        userId: user.id,
        taskId,
        toolType: "PDF",
        toolName: operationDetails.toolName,
        costQuota: created.task.costQuota,
        status: "SUCCESS",
        message: `${operationDetails.toolName} succeeded: ${range}`,
      },
    });

    const task = await prisma.toolTask.findUniqueOrThrow({ where: { id: taskId } });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: `${operationDetails.action}_SUCCESS`, targetType: "ToolTask", targetId: taskId, ...meta });
    logEvent("INFO", "conversion.succeeded", { requestId, taskId, toolType: operationDetails.action, durationMs: Date.now() - startedAt });

    return ok({ task: { ...task, downloadUrl: `/api/tool-tasks/${task.id}/download` }, quota: created.quota, downloadUrl: `/api/tool-tasks/${task.id}/download`, pages: pageNumbers });
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : "PDF split failed";
    const message = getSafePdfOperationMessage(rawMessage, error);
    logEvent("ERROR", "conversion.failed", {
      requestId,
      taskId,
      toolType: operationConfig[operation].action,
      errorCode: rawMessage === "QUOTA_NOT_ENOUGH" ? "QUOTA_NOT_ENOUGH" : `${operationConfig[operation].action}_FAILED`,
    });

    if (taskId) {
      await prisma.toolTask.update({ where: { id: taskId }, data: { status: "FAILED", errorMessage: message } }).catch(() => null);
      const task = await prisma.toolTask.findUnique({ where: { id: taskId } }).catch(() => null);
      if (task) {
        await prisma.usageRecord
          .create({
            data: {
              userId: task.userId,
              taskId,
              toolType: "PDF",
              toolName: operationConfig[operation].toolName,
              costQuota: task.costQuota,
              status: "FAILED",
              message,
            },
          })
          .catch(() => null);
      }
      await writeAuditLog({ actorUserId: userContext?.id, actorEmail: userContext?.email, action: `${operationConfig[operation].action}_FAILED`, targetType: "ToolTask", targetId: taskId, ...meta, metadata: { message } });
    }

    if (rawMessage === "QUOTA_NOT_ENOUGH") {
      return fail("可用额度不足，请前往个人中心补充额度", 402, "QUOTA_NOT_ENOUGH");
    }

    return fail(message, 400, `${operationConfig[operation].action}_FAILED`);
  }
}
