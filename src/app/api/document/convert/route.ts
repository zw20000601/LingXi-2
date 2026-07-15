import { ToolType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { fail, ok } from "@/lib/response";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { consumeQuotaForTask } from "@/lib/quota";
import { convertOfficeToPdfWithGotenberg } from "@/lib/gotenberg/office";
import { convertHtmlToPdfWithGotenberg } from "@/lib/gotenberg/html";
import { convertMarkdownToPdfWithGotenberg } from "@/lib/gotenberg/markdown";
import { convertImagesToPdfWithGotenberg } from "@/lib/gotenberg/images";
import { getSafeGotenbergErrorMessage } from "@/lib/gotenberg/errors";
import { getFileExtension, validateUploadMetadata } from "@/lib/upload-security";
import { saveTaskInputFile, saveTaskOutputFile } from "@/lib/pdf/api";
import { getRequestId, logEvent } from "@/lib/logger";

export const dynamic = "force-dynamic";
const maxImageCount = 20;
const maxImageTotalBytes = 50 * 1024 * 1024;

type ConversionType = "word-to-pdf" | "excel-to-pdf" | "ppt-to-pdf" | "html-to-pdf" | "markdown-to-pdf" | "image-to-pdf";

const conversions: Record<
  ConversionType,
  {
    label: string;
    toolType: ToolType;
    costQuota: number;
    extensions: string[];
    kind: "office" | "html" | "markdown" | "image";
  }
> = {
  "word-to-pdf": { label: "Word to PDF", toolType: ToolType.DOCUMENT, costQuota: 1, extensions: ["doc", "docx"], kind: "office" },
  "excel-to-pdf": { label: "Excel to PDF", toolType: ToolType.DOCUMENT, costQuota: 1, extensions: ["xls", "xlsx"], kind: "office" },
  "ppt-to-pdf": { label: "PPT to PDF", toolType: ToolType.PPT, costQuota: 2, extensions: ["ppt", "pptx"], kind: "office" },
  "html-to-pdf": { label: "HTML to PDF", toolType: ToolType.DOCUMENT, costQuota: 1, extensions: ["html", "htm"], kind: "html" },
  "markdown-to-pdf": { label: "Markdown to PDF", toolType: ToolType.DOCUMENT, costQuota: 1, extensions: ["md", "markdown"], kind: "markdown" },
  "image-to-pdf": { label: "Image to PDF", toolType: ToolType.IMAGE, costQuota: 1, extensions: ["jpg", "jpeg", "png", "webp"], kind: "image" },
};

function getIdempotencyKey(request: Request, formData: FormData) {
  const value = request.headers.get("idempotency-key") ?? formData.get("idempotencyKey");
  return typeof value === "string" ? value : undefined;
}

function getOutputName(fileName: string) {
  return `${fileName.replace(/\.[^.]+$/, "") || "converted"}.pdf`;
}

async function validateConversionFile(file: File, conversion: (typeof conversions)[ConversionType]) {
  const validation = validateUploadMetadata({ name: file.name, size: file.size, type: file.type });
  if (!validation.ok) throw new Error(validation.message);

  const extension = getFileExtension(file.name);
  if (!conversion.extensions.includes(extension)) {
    throw new Error(`Unsupported file format for ${conversion.label}`);
  }

  return { extension };
}

async function convertToPdf(conversion: (typeof conversions)[ConversionType], file: File, buffer: Uint8Array) {
  if (conversion.kind === "office") {
    return convertOfficeToPdfWithGotenberg({ name: file.name, bytes: buffer, mimeType: file.type });
  }
  if (conversion.kind === "html") {
    return convertHtmlToPdfWithGotenberg(new TextDecoder().decode(buffer));
  }
  if (conversion.kind === "markdown") {
    return convertMarkdownToPdfWithGotenberg(new TextDecoder().decode(buffer), file.name);
  }
  return convertImagesToPdfWithGotenberg([{ name: file.name, bytes: buffer, mimeType: file.type || "application/octet-stream" }]);
}

async function prepareImageFiles(formData: FormData, conversion: (typeof conversions)[ConversionType]) {
  const files = formData.getAll("file").filter((item): item is File => item instanceof File);
  if (!files.length) throw new Error("Please choose at least one image");
  if (files.length > maxImageCount) throw new Error(`Image to PDF supports up to ${maxImageCount} images`);

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  if (totalSize > maxImageTotalBytes) throw new Error("Total image size cannot exceed 50MB");

  const buffers: Uint8Array[] = [];
  for (const image of files) {
    await validateConversionFile(image, conversion);
    buffers.push(new Uint8Array(await image.arrayBuffer()));
  }
  return { files, buffers };
}

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  const requestId = getRequestId(request);
  const startedAt = Date.now();
  let taskId: string | undefined;
  let userContext: { id: string; email: string } | undefined;
  let conversionTypeForLog = "DOCUMENT_CONVERT";

  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    userContext = { id: user.id, email: user.email };

    const limited = await checkRateLimit({ key: `document-convert:${user.id}`, limit: 30, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;

    const formData = await request.formData();
    const conversionType = formData.get("conversionType");
    const idempotencyKey = getIdempotencyKey(request, formData);

    if (!idempotencyKey) return fail("Missing idempotency key", 400, "IDEMPOTENCY_KEY_REQUIRED");
    if (typeof conversionType !== "string" || !(conversionType in conversions)) {
      return fail("Unsupported conversion type", 400, "DOCUMENT_CONVERSION_NOT_SUPPORTED");
    }

    const conversion = conversions[conversionType as ConversionType];
    conversionTypeForLog = conversionType;
    const imageInput = conversion.kind === "image" ? await prepareImageFiles(formData, conversion) : null;
    const file = imageInput ? imageInput.files[0] : formData.get("file");
    if (!(file instanceof File)) return fail("Please choose a supported file", 400, "DOCUMENT_FILE_REQUIRED");

    if (!imageInput) await validateConversionFile(file, conversion);
    const buffer = imageInput ? imageInput.buffers[0] : new Uint8Array(await file.arrayBuffer());

    const created = await consumeQuotaForTask({
      userId: user.id,
      toolType: conversion.toolType,
      toolName: conversion.label,
      taskName: conversion.label,
      costQuota: conversion.costQuota,
      idempotencyKey,
      recordUsage: false,
    });
    taskId = created.task.id;
    logEvent("INFO", "task.created", { requestId, userId: user.id, taskId, toolType: conversionTypeForLog });

    if (created.duplicate) {
      await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "DOCUMENT_CONVERT_DUPLICATE_RETURNED", targetType: "ToolTask", targetId: taskId, ...meta });
      return ok({ task: { ...created.task, downloadUrl: created.task.status === "SUCCESS" ? `/api/tool-tasks/${created.task.id}/download` : null }, quota: created.quota, duplicate: true });
    }

    await prisma.toolTask.update({ where: { id: taskId }, data: { status: "PROCESSING" } });
    logEvent("INFO", "conversion.started", { requestId, taskId, toolType: conversionTypeForLog, startTime: new Date(startedAt).toISOString() });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "DOCUMENT_CONVERT_STARTED", targetType: "ToolTask", targetId: taskId, ...meta, metadata: { conversionType, fileCount: imageInput?.files.length ?? 1 } });

    if (imageInput) {
      for (let index = 0; index < imageInput.files.length; index += 1) {
        await saveTaskInputFile({ taskId, userId: user.id, file: imageInput.files[index], bytes: imageInput.buffers[index] });
      }
    } else {
      await saveTaskInputFile({ taskId, userId: user.id, file, bytes: buffer });
    }

    const pdf = imageInput
      ? await convertImagesToPdfWithGotenberg(imageInput.files.map((image, index) => ({ name: image.name, bytes: imageInput.buffers[index], mimeType: image.type || "application/octet-stream" })))
      : await convertToPdf(conversion, file, buffer);
    await saveTaskOutputFile({ taskId, userId: user.id, originalName: imageInput && imageInput.files.length > 1 ? "images.pdf" : getOutputName(file.name), bytes: pdf });

    await prisma.usageRecord.create({
      data: {
        userId: user.id,
        taskId,
        toolType: conversion.toolType,
        toolName: conversion.label,
        costQuota: created.task.costQuota,
        status: "SUCCESS",
        message: `${conversion.label} succeeded`,
      },
    });

    const task = await prisma.toolTask.findUniqueOrThrow({ where: { id: taskId } });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "DOCUMENT_CONVERT_SUCCESS", targetType: "ToolTask", targetId: taskId, ...meta, metadata: { conversionType } });
    logEvent("INFO", "conversion.succeeded", { requestId, taskId, toolType: conversionTypeForLog, durationMs: Date.now() - startedAt });

    return ok({ task: { ...task, downloadUrl: `/api/tool-tasks/${task.id}/download` }, quota: created.quota, downloadUrl: `/api/tool-tasks/${task.id}/download` });
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : "Document conversion failed";
    const message = getSafeGotenbergErrorMessage(error);
    logEvent("ERROR", "conversion.failed", {
      requestId,
      taskId,
      toolType: conversionTypeForLog,
      errorCode: rawMessage === "QUOTA_NOT_ENOUGH" ? "QUOTA_NOT_ENOUGH" : "DOCUMENT_CONVERT_FAILED",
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
              toolType: task.toolType,
              toolName: task.taskName,
              costQuota: task.costQuota,
              status: "FAILED",
              message,
            },
          })
          .catch(() => null);
      }
      await writeAuditLog({ actorUserId: userContext?.id, actorEmail: userContext?.email, action: "DOCUMENT_CONVERT_FAILED", targetType: "ToolTask", targetId: taskId, ...meta, metadata: { code: rawMessage === "QUOTA_NOT_ENOUGH" ? "QUOTA_NOT_ENOUGH" : "DOCUMENT_CONVERT_FAILED" } });
    }

    if (rawMessage === "QUOTA_NOT_ENOUGH") {
      return fail("可用额度不足，请前往个人中心补充额度", 402, "QUOTA_NOT_ENOUGH");
    }

    return fail(message, 400, "DOCUMENT_CONVERT_FAILED");
  }
}
