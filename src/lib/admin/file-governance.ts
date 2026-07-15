import { promises as fs } from "fs";
import path from "path";
import { ToolTaskFileKind, ToolTaskFileStatus, UserRole } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { formatBytes, toSafeStoragePath } from "@/lib/admin/task-governance";

const storageRoot = path.resolve(process.cwd(), "storage");

export type GovernanceActor = {
  id: string;
  email: string;
  role: UserRole | string;
  ip?: string;
  userAgent?: string;
};

export class FileGovernanceError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
  }
}

function assertAdminActor(actor: GovernanceActor) {
  if (actor.role !== UserRole.ADMIN && actor.role !== "ADMIN") {
    throw new FileGovernanceError("Need admin permission.", 403, "FORBIDDEN");
  }
}

function auditMeta(file: Awaited<ReturnType<typeof getRawTaskFile>>) {
  return file
    ? {
        fileId: file.id,
        taskId: file.taskId,
        kind: file.kind,
        governanceStatus: file.governanceStatus,
        safeName: file.safeName,
      }
    : undefined;
}

async function getRawTaskFile(fileId: string) {
  return prisma.toolTaskFile.findUnique({
    where: { id: fileId },
    include: { task: { select: { id: true, status: true, toolType: true, taskName: true } } },
  });
}

export function assertStoragePathSafe(relativePath: string) {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || path.isAbsolute(relativePath)) {
    throw new FileGovernanceError("File path invalid.", 400, "FILE_PATH_INVALID");
  }
  const resolved = path.resolve(storageRoot, normalized);
  if (!resolved.startsWith(storageRoot + path.sep)) {
    throw new FileGovernanceError("File path invalid.", 400, "FILE_PATH_INVALID");
  }
  return { normalized, resolved };
}

async function fileExists(relativePath: string) {
  try {
    const { resolved } = assertStoragePathSafe(relativePath);
    await fs.access(resolved);
    return true;
  } catch {
    return false;
  }
}

export async function serializeTaskFile(fileId: string) {
  const file = await getRawTaskFile(fileId);
  if (!file) return null;
  return {
    id: file.id,
    taskId: file.taskId,
    userId: file.userId,
    taskType: file.task.toolType,
    taskStatus: file.task.status,
    kind: file.kind,
    originalName: file.originalName,
    safeName: file.safeName,
    mimeType: file.mimeType,
    size: file.size,
    sizeLabel: formatBytes(file.size),
    storagePath: toSafeStoragePath(file.path),
    governanceStatus: file.governanceStatus,
    reviewReason: file.reviewReason,
    reviewedAt: file.reviewedAt,
    deletedAt: file.deletedAt,
    deleteReason: file.deleteReason,
    createdAt: file.createdAt,
    fileExists: file.governanceStatus !== "DELETED" ? await fileExists(file.path) : false,
    downloadAllowed: file.kind === "OUTPUT" && file.task.status === "SUCCESS" && file.governanceStatus !== "DELETED",
  };
}

export async function markTaskFileForReview(fileId: string, actor: GovernanceActor, reason?: string) {
  assertAdminActor(actor);
  const file = await getRawTaskFile(fileId);
  if (!file) throw new FileGovernanceError("File not found.", 404, "FILE_NOT_FOUND");
  if (file.governanceStatus === "DELETED") {
    throw new FileGovernanceError("File already deleted.", 400, "FILE_ALREADY_DELETED");
  }
  const updated = await prisma.toolTaskFile.update({
    where: { id: fileId },
    data: {
      governanceStatus: "REVIEW_REQUESTED",
      reviewReason: reason?.slice(0, 240) || null,
      reviewedAt: new Date(),
      reviewedByUserId: actor.id,
    },
  });
  await writeAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "TASK_FILE_REVIEW_REQUESTED",
    targetType: "ToolTaskFile",
    targetId: fileId,
    ip: actor.ip,
    userAgent: actor.userAgent,
    metadata: { ...auditMeta(file), reason: reason?.slice(0, 240) ?? null } as Prisma.InputJsonValue,
  });
  return serializeTaskFile(updated.id);
}

export async function clearTaskFileReview(fileId: string, actor: GovernanceActor) {
  assertAdminActor(actor);
  const file = await getRawTaskFile(fileId);
  if (!file) throw new FileGovernanceError("File not found.", 404, "FILE_NOT_FOUND");
  if (file.governanceStatus === "DELETED") {
    throw new FileGovernanceError("Deleted file cannot be restored in this phase.", 400, "FILE_ALREADY_DELETED");
  }
  const updated = await prisma.toolTaskFile.update({
    where: { id: fileId },
    data: {
      governanceStatus: "ACTIVE",
      reviewReason: null,
      reviewedAt: null,
      reviewedByUserId: null,
    },
  });
  await writeAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "TASK_FILE_REVIEW_CLEARED",
    targetType: "ToolTaskFile",
    targetId: fileId,
    ip: actor.ip,
    userAgent: actor.userAgent,
    metadata: auditMeta(file) as Prisma.InputJsonValue,
  });
  return serializeTaskFile(updated.id);
}

export async function deleteTaskFileWithConfirmation(input: {
  fileId: string;
  actor: GovernanceActor;
  confirmText?: string;
  reason?: string;
}) {
  assertAdminActor(input.actor);
  const file = await getRawTaskFile(input.fileId);
  if (!file) throw new FileGovernanceError("File not found.", 404, "FILE_NOT_FOUND");
  if (file.governanceStatus === "DELETED") {
    throw new FileGovernanceError("File already deleted.", 400, "FILE_ALREADY_DELETED");
  }
  if (input.confirmText !== "DELETE") {
    throw new FileGovernanceError("Type DELETE to confirm file deletion.", 400, "FILE_DELETE_CONFIRMATION_REQUIRED");
  }
  if (!input.reason?.trim()) {
    throw new FileGovernanceError("Delete reason required.", 400, "FILE_DELETE_REASON_REQUIRED");
  }
  if (file.kind !== ToolTaskFileKind.OUTPUT) {
    throw new FileGovernanceError("Only output files can be deleted in this phase.", 400, "FILE_DELETE_NOT_ALLOWED");
  }

  await writeAuditLog({
    actorUserId: input.actor.id,
    actorEmail: input.actor.email,
    action: "TASK_FILE_DELETE_ATTEMPTED",
    targetType: "ToolTaskFile",
    targetId: file.id,
    ip: input.actor.ip,
    userAgent: input.actor.userAgent,
    metadata: auditMeta(file) as Prisma.InputJsonValue,
  });

  let resolved: string;
  try {
    resolved = assertStoragePathSafe(file.path).resolved;
  } catch (error) {
    await writeAuditLog({
      actorUserId: input.actor.id,
      actorEmail: input.actor.email,
      action: "TASK_FILE_DELETE_FAILED",
      targetType: "ToolTaskFile",
      targetId: file.id,
      ip: input.actor.ip,
      userAgent: input.actor.userAgent,
      metadata: { ...auditMeta(file), reason: "FILE_PATH_INVALID" } as Prisma.InputJsonValue,
    });
    throw error;
  }

  try {
    await fs.unlink(resolved);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") {
      await writeAuditLog({
        actorUserId: input.actor.id,
        actorEmail: input.actor.email,
        action: "TASK_FILE_DELETE_FAILED",
        targetType: "ToolTaskFile",
        targetId: file.id,
        ip: input.actor.ip,
        userAgent: input.actor.userAgent,
        metadata: { ...auditMeta(file), reason: "FILE_DELETE_FAILED" } as Prisma.InputJsonValue,
      });
      throw new FileGovernanceError("File delete failed.", 500, "FILE_DELETE_FAILED");
    }
  }

  const updated = await prisma.toolTaskFile.update({
    where: { id: file.id },
    data: {
      governanceStatus: "DELETED",
      deletedAt: new Date(),
      deletedByUserId: input.actor.id,
      deleteReason: input.reason.slice(0, 240),
      deleteConfirmedAt: new Date(),
    },
  });
  await writeAuditLog({
    actorUserId: input.actor.id,
    actorEmail: input.actor.email,
    action: "TASK_FILE_DELETED",
    targetType: "ToolTaskFile",
    targetId: file.id,
    ip: input.actor.ip,
    userAgent: input.actor.userAgent,
    metadata: { ...auditMeta(file), reason: input.reason.slice(0, 240) } as Prisma.InputJsonValue,
  });
  return serializeTaskFile(updated.id);
}

export async function listRecentGovernanceFiles(params: URLSearchParams) {
  const limit = Math.min(Math.max(Number(params.get("limit") ?? 20), 1), 60);
  const status = params.get("status");
  const kind = params.get("kind");
  const where: Prisma.ToolTaskFileWhereInput = {};
  if (status && Object.values(ToolTaskFileStatus).includes(status as ToolTaskFileStatus)) {
    where.governanceStatus = status as ToolTaskFileStatus;
  }
  if (kind && Object.values(ToolTaskFileKind).includes(kind as ToolTaskFileKind)) {
    where.kind = kind as ToolTaskFileKind;
  }
  const files = await prisma.toolTaskFile.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { task: { select: { id: true, status: true, toolType: true, taskName: true } } },
  });
  return Promise.all(files.map((file) => serializeTaskFile(file.id)));
}
