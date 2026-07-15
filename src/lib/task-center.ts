import { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";

export const taskStatusLabels: Record<string, string> = {
  PENDING: "等待处理",
  PROCESSING: "处理中",
  SUCCESS: "已完成",
  FAILED: "失败",
  CANCELLED: "已取消",
};

function taskWhere(userId: string, includeDeleted = false): Prisma.ToolTaskWhereInput {
  return includeDeleted ? { userId } : { userId, deletedAt: null };
}

function safeDownload(task: { id: string; status: string; deletedAt: Date | null }) {
  return task.status === "SUCCESS" && !task.deletedAt ? `/api/tool-tasks/${task.id}/download` : null;
}

export async function listUserTasks(userId: string, limit = 50) {
  const tasks = await prisma.toolTask.findMany({
    where: taskWhere(userId),
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 50),
    include: {
      files: { select: { id: true, kind: true, originalName: true, safeName: true, mimeType: true, size: true, governanceStatus: true } },
    },
  });
  return tasks.map((task) => ({
    ...task,
    statusLabel: taskStatusLabels[task.status] ?? task.status,
    downloadUrl: safeDownload(task),
  }));
}

export async function getUserTaskDetail(taskId: string, userId: string, role: UserRole) {
  const task = await prisma.toolTask.findFirst({
    where: role === UserRole.ADMIN ? { id: taskId } : { id: taskId, ...taskWhere(userId) },
    include: {
      files: { orderBy: [{ kind: "asc" }, { createdAt: "asc" }] },
      usageRecords: { orderBy: { createdAt: "desc" } },
      user: { select: { id: true, email: true, name: true } },
    },
  });
  if (!task) return null;

  const auditLogs = await prisma.auditLog.findMany({
    where: { targetType: "ToolTask", targetId: task.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, action: true, actorEmail: true, createdAt: true, metadata: true },
  });
  return { ...task, statusLabel: taskStatusLabels[task.status] ?? task.status, downloadUrl: safeDownload(task), auditLogs };
}

export async function softDeleteUserTask(taskId: string, userId: string, actorEmail: string, meta: { ip?: string; userAgent?: string }) {
  return prisma.$transaction(async (tx) => {
    const task = await tx.toolTask.findFirst({ where: { id: taskId, userId, deletedAt: null } });
    if (!task) return null;
    const updated = await tx.toolTask.update({ where: { id: task.id }, data: { deletedAt: new Date() } });
    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        actorEmail,
        action: "USER_TASK_HISTORY_HIDDEN",
        targetType: "ToolTask",
        targetId: task.id,
        metadata: { status: task.status, costQuota: task.costQuota, fileCount: await tx.toolTaskFile.count({ where: { taskId: task.id } }) },
        ...meta,
      },
    });
    return updated;
  });
}
