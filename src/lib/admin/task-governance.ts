import { promises as fs } from "fs";
import path from "path";
import { Prisma, TaskStatus, ToolTaskFileStatus, ToolType } from "@prisma/client";
import { prisma } from "@/lib/db";

const storageRoot = path.resolve(process.cwd(), "storage");
const managedStorageDirs = ["uploads", "outputs", "tmp"] as const;

export function toSafeStoragePath(value: string | null | undefined) {
  if (!value) return null;
  const normalized = value.replace(/\\/g, "/").replace(/^\/+/, "");
  if (path.isAbsolute(value) || normalized.includes("..")) return "[unsafe-path-hidden]";
  return normalized;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function buildTaskWhere(params: URLSearchParams): Prisma.ToolTaskWhereInput {
  const status = params.get("status");
  const toolType = params.get("toolType");
  const userId = params.get("userId");
  const createdFrom = params.get("createdFrom");
  const createdTo = params.get("createdTo");
  const where: Prisma.ToolTaskWhereInput = {};

  if (status && Object.values(TaskStatus).includes(status as TaskStatus)) {
    where.status = status as TaskStatus;
  }
  if (toolType && Object.values(ToolType).includes(toolType as ToolType)) {
    where.toolType = toolType as ToolType;
  }
  if (userId) where.userId = userId;
  if (createdFrom || createdTo) {
    where.createdAt = {
      ...(createdFrom ? { gte: new Date(createdFrom) } : {}),
      ...(createdTo ? { lte: new Date(createdTo) } : {}),
    };
  }

  return where;
}

export async function listAdminTasks(params: URLSearchParams) {
  const page = Math.max(Number(params.get("page") ?? 1), 1);
  const pageSize = Math.min(Math.max(Number(params.get("pageSize") ?? 20), 1), 100);
  const where = buildTaskWhere(params);
  const [items, total] = await Promise.all([
    prisma.toolTask.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: { select: { id: true, email: true, name: true } },
        files: { select: { id: true, kind: true } },
      },
    }),
    prisma.toolTask.count({ where }),
  ]);

  return {
    items: items.map((task) => ({
      id: task.id,
      userId: task.userId,
      user: task.user,
      toolType: task.toolType,
      taskName: task.taskName,
      status: task.status,
      costQuota: task.costQuota,
      inputName: task.inputName,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      completedAt: task.completedAt,
      deletedAt: task.deletedAt,
      errorMessage: task.errorMessage,
      fileCount: task.files.length,
    })),
    total,
    page,
    pageSize,
  };
}

export async function getAdminTaskDetail(id: string) {
  const task = await prisma.toolTask.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, name: true, role: true } },
      files: { orderBy: [{ kind: "asc" }, { createdAt: "asc" }] },
      usageRecords: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!task) return null;

  const auditLogs = await prisma.auditLog.findMany({
    where: {
      OR: [
        { targetType: "ToolTask", targetId: task.id },
        { actorUserId: task.userId, action: { in: ["UPLOAD_VALIDATED", "UPLOAD_REJECTED"] } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return {
    id: task.id,
    userId: task.userId,
    user: task.user,
    toolType: task.toolType,
    taskName: task.taskName,
    status: task.status,
    costQuota: task.costQuota,
    inputName: task.inputName,
    inputUrl: null,
    outputUrl: toSafeStoragePath(task.outputUrl),
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    completedAt: task.completedAt,
    deletedAt: task.deletedAt,
    errorMessage: task.errorMessage,
    errorCode: task.status === "FAILED" ? "TASK_FAILED" : null,
    files: task.files.map((file) => ({
      id: file.id,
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
    })),
    usageRecords: task.usageRecords.map((record) => ({
      id: record.id,
      taskId: record.taskId,
      toolType: record.toolType,
      toolName: record.toolName,
      costQuota: record.costQuota,
      status: record.status,
      message: record.message,
      createdAt: record.createdAt,
    })),
    auditLogs: auditLogs.map((log) => ({
      id: log.id,
      action: log.action,
      actorEmail: log.actorEmail,
      targetType: log.targetType,
      targetId: log.targetId,
      createdAt: log.createdAt,
    })),
  };
}

async function walkStorage(dir: string, relativePrefix: string, expiredBefore: Date) {
  let fileCount = 0;
  let totalBytes = 0;
  let expiredCount = 0;
  let expiredBytes = 0;

  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relativePath = `${relativePrefix}/${entry.name}`;
      if (entry.isDirectory()) {
        const nested = await walkStorage(fullPath, relativePath, expiredBefore);
        fileCount += nested.fileCount;
        totalBytes += nested.totalBytes;
        expiredCount += nested.expiredCount;
        expiredBytes += nested.expiredBytes;
      } else if (entry.isFile()) {
        const stat = await fs.stat(fullPath);
        fileCount += 1;
        totalBytes += stat.size;
        if (stat.mtime < expiredBefore) {
          expiredCount += 1;
          expiredBytes += stat.size;
        }
      }
    }
  } catch {
    return { fileCount, totalBytes, expiredCount, expiredBytes };
  }

  return { fileCount, totalBytes, expiredCount, expiredBytes };
}

export async function getStorageGovernanceSummary(params = new URLSearchParams()) {
  const expiredBefore = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const status = params.get("status");
  const kind = params.get("kind");
  const limit = Math.min(Math.max(Number(params.get("limit") ?? 20), 1), 60);
  const recentWhere: Prisma.ToolTaskFileWhereInput = {};
  if (status && Object.values(ToolTaskFileStatus).includes(status as ToolTaskFileStatus)) {
    recentWhere.governanceStatus = status as ToolTaskFileStatus;
  }
  if (kind && ["INPUT", "OUTPUT"].includes(kind)) {
    recentWhere.kind = kind as "INPUT" | "OUTPUT";
  }
  const directories = await Promise.all(
    managedStorageDirs.map(async (name) => {
      const summary = await walkStorage(path.join(storageRoot, name), name, expiredBefore);
      return {
        name,
        path: `storage/${name}`,
        fileCount: summary.fileCount,
        totalBytes: summary.totalBytes,
        totalSize: formatBytes(summary.totalBytes),
        expiredCandidates: summary.expiredCount,
        expiredBytes: summary.expiredBytes,
        expiredSize: formatBytes(summary.expiredBytes),
        mode: "read-only",
      };
    }),
  );
  const [taskFileCount, activeCount, reviewRequestedCount, deletedCount, recentFiles] = await Promise.all([
    prisma.toolTaskFile.count(),
    prisma.toolTaskFile.count({ where: { governanceStatus: "ACTIVE" } }),
    prisma.toolTaskFile.count({ where: { governanceStatus: "REVIEW_REQUESTED" } }),
    prisma.toolTaskFile.count({ where: { governanceStatus: "DELETED" } }),
    prisma.toolTaskFile.findMany({
      where: recentWhere,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { task: { select: { id: true, status: true, toolType: true } } },
    }),
  ]);
  const files = await Promise.all(
    recentFiles.map(async (file) => {
      let exists = false;
      if (file.governanceStatus !== "DELETED") {
        try {
          const resolved = path.resolve(storageRoot, file.path);
          if (resolved.startsWith(storageRoot + path.sep)) {
            await fs.access(resolved);
            exists = true;
          }
        } catch {
          exists = false;
        }
      }
      return {
        id: file.id,
        taskId: file.taskId,
        taskType: file.task.toolType,
        taskStatus: file.task.status,
        kind: file.kind,
        safeName: file.safeName,
        originalName: file.originalName,
        mimeType: file.mimeType,
        size: file.size,
        sizeLabel: formatBytes(file.size),
        storagePath: toSafeStoragePath(file.path),
        governanceStatus: file.governanceStatus,
        reviewReason: file.reviewReason,
        reviewedAt: file.reviewedAt,
        deletedAt: file.deletedAt,
        createdAt: file.createdAt,
        fileExists: exists,
        downloadAllowed: file.kind === "OUTPUT" && file.task.status === "SUCCESS" && file.governanceStatus !== "DELETED" && exists,
      };
    }),
  );
  return {
    root: "storage",
    policy: "manual review and confirmed delete only; no automatic deletion",
    taskFileCount,
    governance: {
      ACTIVE: activeCount,
      REVIEW_REQUESTED: reviewRequestedCount,
      DELETED: deletedCount,
    } satisfies Record<ToolTaskFileStatus, number>,
    recentFiles: files,
    directories,
    totals: {
      fileCount: directories.reduce((sum, item) => sum + item.fileCount, 0),
      totalBytes: directories.reduce((sum, item) => sum + item.totalBytes, 0),
      totalSize: formatBytes(directories.reduce((sum, item) => sum + item.totalBytes, 0)),
      expiredCandidates: directories.reduce((sum, item) => sum + item.expiredCandidates, 0),
    },
  };
}
