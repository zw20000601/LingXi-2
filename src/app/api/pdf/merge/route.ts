import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { fail, ok } from "@/lib/response";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { mergePdfBuffers } from "@/lib/pdf/merge";
import { createPdfTask, getIdempotencyKey, pdfTotalUploadLimit, saveTaskInputFile, saveTaskOutputFile, validatePdfFile } from "@/lib/pdf/api";
import { getSafeGotenbergErrorMessage } from "@/lib/gotenberg/errors";
import { getRequestId, logEvent } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  const requestId = getRequestId(request);
  const startedAt = Date.now();
  let taskId: string | undefined;
  let userContext: { id: string; email: string } | undefined;

  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    userContext = { id: user.id, email: user.email };

    const limited = await checkRateLimit({ key: `pdf-merge:${user.id}`, limit: 30, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;

    const formData = await request.formData();
    const files = formData.getAll("files").filter((file): file is File => file instanceof File);
    const idempotencyKey = getIdempotencyKey(request, formData);
    if (!idempotencyKey) return fail("Missing idempotency key", 400, "IDEMPOTENCY_KEY_REQUIRED");
    if (files.length < 2) return fail("PDF merge requires at least 2 files", 400, "PDF_MERGE_MIN_FILES");

    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    if (totalSize > pdfTotalUploadLimit) return fail("Total PDF size cannot exceed 50MB", 400, "PDF_TOTAL_TOO_LARGE");

    const buffers: Uint8Array[] = [];
    for (const file of files) {
      await validatePdfFile(file);
      buffers.push(new Uint8Array(await file.arrayBuffer()));
    }

    const created = await createPdfTask({ userId: user.id, taskName: "PDF merge", idempotencyKey });
    taskId = created.task.id;
    logEvent("INFO", "task.created", { requestId, userId: user.id, taskId, toolType: "PDF_MERGE" });
    if (created.duplicate) {
      await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "PDF_MERGE_DUPLICATE_RETURNED", targetType: "ToolTask", targetId: taskId, ...meta });
      return ok({ task: { ...created.task, downloadUrl: created.task.status === "SUCCESS" ? `/api/tool-tasks/${created.task.id}/download` : null }, quota: created.quota, duplicate: true });
    }

    await prisma.toolTask.update({ where: { id: taskId }, data: { status: "PROCESSING" } });
    logEvent("INFO", "conversion.started", { requestId, taskId, toolType: "PDF_MERGE", startTime: new Date(startedAt).toISOString() });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "PDF_MERGE_STARTED", targetType: "ToolTask", targetId: taskId, ...meta, metadata: { fileCount: files.length } });

    for (let index = 0; index < files.length; index += 1) {
      await saveTaskInputFile({ taskId, userId: user.id, file: files[index], bytes: buffers[index] });
    }

    const merged = await mergePdfBuffers(buffers);
    await saveTaskOutputFile({ taskId, userId: user.id, originalName: "merged.pdf", bytes: merged });
    await prisma.usageRecord.create({
      data: {
        userId: user.id,
        taskId,
        toolType: "PDF",
        toolName: "PDF merge",
        costQuota: created.task.costQuota,
        status: "SUCCESS",
        message: "PDF merge succeeded",
      },
    });

    const task = await prisma.toolTask.findUniqueOrThrow({ where: { id: taskId } });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "PDF_MERGE_SUCCESS", targetType: "ToolTask", targetId: taskId, ...meta });
    logEvent("INFO", "conversion.succeeded", { requestId, taskId, toolType: "PDF_MERGE", durationMs: Date.now() - startedAt });

    return ok({ task: { ...task, downloadUrl: `/api/tool-tasks/${task.id}/download` }, quota: created.quota, downloadUrl: `/api/tool-tasks/${task.id}/download` });
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : "PDF merge failed";
    const message = getSafeGotenbergErrorMessage(error);
    logEvent("ERROR", "conversion.failed", {
      requestId,
      taskId,
      toolType: "PDF_MERGE",
      errorCode: rawMessage === "QUOTA_NOT_ENOUGH" ? "QUOTA_NOT_ENOUGH" : "PDF_MERGE_FAILED",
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
              toolName: "PDF merge",
              costQuota: task.costQuota,
              status: "FAILED",
              message,
            },
          })
          .catch(() => null);
      }
      await writeAuditLog({ actorUserId: userContext?.id, actorEmail: userContext?.email, action: "PDF_MERGE_FAILED", targetType: "ToolTask", targetId: taskId, ...meta, metadata: { message } });
    }

    if (rawMessage === "QUOTA_NOT_ENOUGH") {
      return fail("可用额度不足，请前往个人中心补充额度", 402, "QUOTA_NOT_ENOUGH");
    }

    return fail(message, 400, "PDF_MERGE_FAILED");
  }
}
