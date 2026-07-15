import { ToolType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { consumeQuotaForTask } from "@/lib/quota";
import { getFileExtension, validateUploadMetadata } from "@/lib/upload-security";
import { createStoredFileName, saveStorageFile } from "@/lib/pdf/storage";

export const pdfCostQuota = 2;
export const pdfTotalUploadLimit = 50 * 1024 * 1024;

export async function validatePdfFile(file: File) {
  const validation = validateUploadMetadata({ name: file.name, size: file.size, type: file.type });
  if (!validation.ok) throw new Error(validation.message);
  if (validation.extension !== "pdf" || file.type !== "application/pdf") {
    throw new Error("只支持 PDF 文件");
  }
  return validation;
}

export function getIdempotencyKey(request: Request, formData: FormData) {
  const value = request.headers.get("idempotency-key") ?? formData.get("idempotencyKey");
  return typeof value === "string" ? value : undefined;
}

export async function createPdfTask(input: {
  userId: string;
  taskName: string;
  idempotencyKey?: string;
}) {
  return consumeQuotaForTask({
    userId: input.userId,
    toolType: ToolType.PDF,
    toolName: "PDF 工具",
    taskName: input.taskName,
    costQuota: pdfCostQuota,
    idempotencyKey: input.idempotencyKey,
    recordUsage: false,
  });
}

export async function saveTaskInputFile(input: {
  taskId: string;
  userId: string;
  file: File;
  bytes: Uint8Array;
}) {
  const extension = getFileExtension(input.file.name) || "bin";
  const fileName = createStoredFileName(input.file.name, extension);
  const saved = await saveStorageFile("uploads", fileName, input.bytes);
  await prisma.toolTaskFile.create({
    data: {
      taskId: input.taskId,
      userId: input.userId,
      kind: "INPUT",
      originalName: input.file.name,
      safeName: fileName,
      mimeType: input.file.type || "application/pdf",
      size: input.file.size,
      path: saved.relativePath,
    },
  });
}

export async function saveTaskOutputFile(input: {
  taskId: string;
  userId: string;
  originalName: string;
  bytes: Uint8Array;
  mimeType?: string;
  extension?: string;
}) {
  const extension = input.extension ?? "pdf";
  const fileName = createStoredFileName(input.originalName, extension);
  const saved = await saveStorageFile("outputs", fileName, input.bytes);
  await prisma.toolTaskFile.create({
    data: {
      taskId: input.taskId,
      userId: input.userId,
      kind: "OUTPUT",
      originalName: input.originalName,
      safeName: fileName,
      mimeType: input.mimeType ?? "application/pdf",
      size: input.bytes.byteLength,
      path: saved.relativePath,
    },
  });
  await prisma.toolTask.update({
    where: { id: input.taskId },
    data: {
      outputUrl: saved.relativePath,
      status: "SUCCESS",
      completedAt: new Date(),
      errorMessage: null,
    },
  });
  return { relativePath: saved.relativePath, fileName };
}
