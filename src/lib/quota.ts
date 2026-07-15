import { Prisma, TaskStatus, ToolType, UserRole } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";

type Tx = Prisma.TransactionClient | PrismaClient;

export async function getOrCreateQuota(userId: string, client: Tx = prisma) {
  return client.userQuota.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      totalQuota: 20,
      usedQuota: 0,
      remainingQuota: 20,
    },
  });
}

export async function addQuota(userId: string, amount: number, client: Tx = prisma) {
  const quota = await getOrCreateQuota(userId, client);
  return client.userQuota.update({
    where: { id: quota.id },
    data: {
      totalQuota: { increment: amount },
      remainingQuota: { increment: amount },
    },
  });
}

export async function spendQuota(userId: string, amount: number, client: Tx = prisma) {
  const user = await client.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (user?.role === UserRole.ADMIN) return getOrCreateQuota(userId, client);
  const quota = await getOrCreateQuota(userId, client);
  if (quota.remainingQuota < amount) {
    throw new Error("QUOTA_NOT_ENOUGH");
  }
  return client.userQuota.update({
    where: { id: quota.id },
    data: {
      usedQuota: { increment: amount },
      remainingQuota: { decrement: amount },
    },
  });
}

export function getToolQuotaCost(toolType: ToolType) {
  const costs: Record<ToolType, number> = {
    VIDEO: 1,
    DOCUMENT: 1,
    PPT: 2,
    PDF: 2,
    IMAGE: 1,
    AI_TEXT: 2,
  };
  return costs[toolType];
}

export async function consumeQuotaForTask({
  userId,
  toolType,
  toolName,
  taskName,
  costQuota,
  inputName,
  inputUrl,
  idempotencyKey,
  recordUsage = true,
}: {
  userId: string;
  toolType: ToolType;
  toolName: string;
  taskName: string;
  costQuota?: number;
  inputName?: string;
  inputUrl?: string;
  idempotencyKey?: string;
  recordUsage?: boolean;
}) {
  const finalCost = costQuota ?? getToolQuotaCost(toolType);

  try {
    return await prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await tx.toolTask.findUnique({
          where: { userId_idempotencyKey: { userId, idempotencyKey } },
        });
        if (existing) {
          const quota = await getOrCreateQuota(userId, tx);
          return { task: existing, quota, duplicate: true };
        }
      }

      const account = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { role: true },
      });
      const effectiveCost = account.role === UserRole.ADMIN ? 0 : finalCost;

      const task = await tx.toolTask.create({
        data: {
          userId,
          toolType,
          taskName,
          inputName,
          inputUrl,
          idempotencyKey,
          status: TaskStatus.PENDING,
          costQuota: effectiveCost,
        },
      });

      const quota = await getOrCreateQuota(userId, tx);
      if (effectiveCost > 0) {
        const updated = await tx.userQuota.updateMany({
          where: {
            id: quota.id,
            remainingQuota: { gte: effectiveCost },
          },
          data: {
            usedQuota: { increment: effectiveCost },
            remainingQuota: { decrement: effectiveCost },
          },
        });

        if (updated.count !== 1) {
          throw new Error("QUOTA_NOT_ENOUGH");
        }
      }

      if (recordUsage) {
        await tx.usageRecord.create({
          data: {
            userId,
            taskId: task.id,
            toolType,
            toolName,
            costQuota: effectiveCost,
            status: TaskStatus.SUCCESS,
            message: effectiveCost === 0 ? `管理员免额度创建任务：${taskName}` : `已创建任务：${taskName}`,
          },
        });
      }

      const nextQuota = await tx.userQuota.findUniqueOrThrow({ where: { id: quota.id } });
      return { task, quota: nextQuota, duplicate: false };
    });
  } catch (error) {
    if (
      idempotencyKey &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const task = await prisma.toolTask.findUniqueOrThrow({
        where: { userId_idempotencyKey: { userId, idempotencyKey } },
      });
      const quota = await getOrCreateQuota(userId);
      return { task, quota, duplicate: true };
    }
    throw error;
  }
}
