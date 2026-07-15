import { Prisma, UserRole, UserStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getOrCreateQuota } from "@/lib/quota";

const maxQuotaValue = 1_000_000;

export const quotaChangeSchema = z.object({
  operation: z.enum(["INCREASE", "DECREASE", "SET"]),
  value: z.number().int().finite().min(0).max(maxQuotaValue),
}).superRefine((value, context) => {
  if (value.operation !== "SET" && value.value < 1) {
    context.addIssue({ code: "custom", path: ["value"], message: "增减额度必须为正整数" });
  }
});

export const roleChangeSchema = z.object({ role: z.nativeEnum(UserRole) });
export const statusChangeSchema = z.object({ status: z.nativeEnum(UserStatus) });

type Actor = { id: string; email: string; role: UserRole };
type Meta = { ip?: string; userAgent?: string };

export class UserGovernanceError extends Error {
  constructor(message: string, public readonly code: string, public readonly status = 400) {
    super(message);
  }
}

function assertAdmin(actor: Actor) {
  if (actor.role !== UserRole.ADMIN) throw new UserGovernanceError("需要管理员权限", "FORBIDDEN", 403);
}

function writeTransactionAudit(tx: Prisma.TransactionClient, actor: Actor, action: string, targetId: string, metadata: Prisma.InputJsonValue, meta: Meta) {
  return tx.auditLog.create({
    data: {
      actorUserId: actor.id,
      actorEmail: actor.email,
      action,
      targetType: "User",
      targetId,
      metadata,
      ...meta,
    },
  });
}

function inTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function changeUserQuota(actor: Actor, targetUserId: string, input: z.infer<typeof quotaChangeSchema>, meta: Meta = {}) {
  assertAdmin(actor);
  const parsedInput = quotaChangeSchema.parse(input);
  return inTransaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: targetUserId }, select: { id: true } });
    if (!target) throw new UserGovernanceError("用户不存在", "USER_NOT_FOUND", 404);
    const quota = await getOrCreateQuota(target.id, tx);
    const before = { totalQuota: quota.totalQuota, usedQuota: quota.usedQuota, remainingQuota: quota.remainingQuota };
    if (parsedInput.operation === "DECREASE" && parsedInput.value > quota.remainingQuota) {
      throw new UserGovernanceError("减少额度不能超过当前余额", "QUOTA_DECREASE_EXCEEDS_BALANCE");
    }

    const data = parsedInput.operation === "INCREASE"
      ? { totalQuota: { increment: parsedInput.value }, remainingQuota: { increment: parsedInput.value } }
      : parsedInput.operation === "DECREASE"
        ? { totalQuota: { decrement: parsedInput.value }, remainingQuota: { decrement: parsedInput.value } }
        : { totalQuota: quota.usedQuota + parsedInput.value, remainingQuota: parsedInput.value };
    const updated = await tx.userQuota.update({ where: { id: quota.id }, data });
    await writeTransactionAudit(
      tx,
      actor,
      `ADMIN_USER_QUOTA_${parsedInput.operation}`,
      target.id,
      { before, value: parsedInput.value, after: { totalQuota: updated.totalQuota, usedQuota: updated.usedQuota, remainingQuota: updated.remainingQuota }, operation: parsedInput.operation },
      meta,
    );
    return updated;
  });
}

async function getTarget(tx: Prisma.TransactionClient, targetUserId: string) {
  const target = await tx.user.findUnique({ where: { id: targetUserId }, select: { id: true, role: true, status: true } });
  if (!target) throw new UserGovernanceError("用户不存在", "USER_NOT_FOUND", 404);
  return target;
}

async function assertNotLastActiveAdmin(tx: Prisma.TransactionClient, target: { role: UserRole; status: UserStatus }) {
  if (target.role !== UserRole.ADMIN || target.status !== UserStatus.ACTIVE) return;
  const count = await tx.user.count({ where: { role: UserRole.ADMIN, status: UserStatus.ACTIVE } });
  if (count <= 1) throw new UserGovernanceError("不能操作最后一个有效管理员", "LAST_ACTIVE_ADMIN_PROTECTED");
}

export async function changeUserRole(actor: Actor, targetUserId: string, nextRole: UserRole, meta: Meta = {}) {
  assertAdmin(actor);
  return inTransaction(async (tx) => {
    const target = await getTarget(tx, targetUserId);
    if (target.id === actor.id && nextRole !== target.role) throw new UserGovernanceError("管理员不能修改自己的角色", "SELF_ROLE_CHANGE_FORBIDDEN");
    if (target.role === UserRole.ADMIN && nextRole === UserRole.USER) await assertNotLastActiveAdmin(tx, target);
    const user = await tx.user.update({ where: { id: target.id }, data: { role: nextRole }, select: { id: true, role: true, status: true } });
    await writeTransactionAudit(tx, actor, "ADMIN_USER_ROLE_UPDATED", target.id, { before: { role: target.role }, after: { role: user.role } }, meta);
    return user;
  });
}

export async function changeUserStatus(actor: Actor, targetUserId: string, nextStatus: UserStatus, meta: Meta = {}) {
  assertAdmin(actor);
  return inTransaction(async (tx) => {
    const target = await getTarget(tx, targetUserId);
    if (target.id === actor.id && nextStatus !== target.status) throw new UserGovernanceError("管理员不能修改自己的状态", "SELF_STATUS_CHANGE_FORBIDDEN");
    if (target.status === UserStatus.ACTIVE && nextStatus === UserStatus.DISABLED) await assertNotLastActiveAdmin(tx, target);
    const user = await tx.user.update({ where: { id: target.id }, data: { status: nextStatus }, select: { id: true, role: true, status: true } });
    await writeTransactionAudit(tx, actor, nextStatus === UserStatus.DISABLED ? "ADMIN_USER_DISABLED" : "ADMIN_USER_ENABLED", target.id, { before: { status: target.status }, after: { status: user.status } }, meta);
    return user;
  });
}
