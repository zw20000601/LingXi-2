import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { UserRole, UserStatus } from "@prisma/client";
import { changeUserQuota, changeUserRole, changeUserStatus, quotaChangeSchema } from "@/lib/admin/user-governance";
import { consumeQuotaForTask } from "@/lib/quota";
import { cleanupTestData, createTestAdmin, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("admin user governance DB integration", () => {
  beforeEach(async () => {
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("keeps normal quota rules and gives ADMIN tasks zero quota cost", async () => {
    const user = await createTestUser(prisma!, "quota-normal", 2);
    const admin = await createTestAdmin(prisma!, "quota-admin");
    await prisma!.userQuota.update({ where: { userId: admin.id }, data: { totalQuota: 0, usedQuota: 0, remainingQuota: 0 } });

    await consumeQuotaForTask({ userId: user.id, toolType: "DOCUMENT", toolName: "TEST normal", taskName: "TEST-normal-task", costQuota: 2, idempotencyKey: "normal-quota-key-123" });
    await expect(consumeQuotaForTask({ userId: user.id, toolType: "DOCUMENT", toolName: "TEST normal", taskName: "TEST-normal-empty", costQuota: 1, idempotencyKey: "normal-empty-key-123" })).rejects.toThrow("QUOTA_NOT_ENOUGH");

    const adminResult = await consumeQuotaForTask({ userId: admin.id, toolType: "PDF", toolName: "TEST admin", taskName: "TEST-admin-task", costQuota: 2, idempotencyKey: "admin-zero-key-123" });
    const adminQuota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: admin.id } });
    const usage = await prisma!.usageRecord.findFirstOrThrow({ where: { taskId: adminResult.task.id } });
    expect(adminResult.task.costQuota).toBe(0);
    expect(adminQuota.remainingQuota).toBe(0);
    expect(adminQuota.usedQuota).toBe(0);
    expect(usage.costQuota).toBe(0);
  });

  it("changes quota atomically, rejects invalid decreases, and audits every change", async () => {
    const admin = await createTestAdmin(prisma!, "quota-actor");
    const target = await createTestUser(prisma!, "quota-target", 10);
    const actor = { id: admin.id, email: admin.email, role: UserRole.ADMIN };

    await expect(changeUserQuota(actor, target.id, { operation: "INCREASE", value: 3 })).resolves.toMatchObject({ remainingQuota: 13 });
    await expect(changeUserQuota(actor, target.id, { operation: "DECREASE", value: 4 })).resolves.toMatchObject({ remainingQuota: 9 });
    await expect(changeUserQuota(actor, target.id, { operation: "SET", value: 6 })).resolves.toMatchObject({ remainingQuota: 6 });
    await expect(changeUserQuota(actor, target.id, { operation: "DECREASE", value: 7 })).rejects.toMatchObject({ code: "QUOTA_DECREASE_EXCEEDS_BALANCE" });
    await expect(changeUserQuota({ ...actor, role: UserRole.USER }, target.id, { operation: "INCREASE", value: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });

    const audits = await prisma!.auditLog.findMany({ where: { targetId: target.id, action: { startsWith: "ADMIN_USER_QUOTA_" } } });
    expect(audits.map((item) => item.action).sort()).toEqual(["ADMIN_USER_QUOTA_DECREASE", "ADMIN_USER_QUOTA_INCREASE", "ADMIN_USER_QUOTA_SET"]);
    expect(JSON.stringify(audits[0].metadata)).toContain("remainingQuota");
  });

  it("protects self and manages another user's role plus status with audit records", async () => {
    const admin = await createTestAdmin(prisma!, "role-actor");
    const backup = await createTestAdmin(prisma!, "role-backup");
    const target = await createTestUser(prisma!, "role-target", 5);
    const actor = { id: admin.id, email: admin.email, role: UserRole.ADMIN };

    await expect(changeUserRole(actor, target.id, UserRole.ADMIN)).resolves.toMatchObject({ role: UserRole.ADMIN });
    await expect(changeUserRole(actor, backup.id, UserRole.USER)).resolves.toMatchObject({ role: UserRole.USER });
    await expect(changeUserRole(actor, admin.id, UserRole.USER)).rejects.toMatchObject({ code: "SELF_ROLE_CHANGE_FORBIDDEN" });
    await expect(changeUserStatus(actor, target.id, UserStatus.DISABLED)).resolves.toMatchObject({ status: UserStatus.DISABLED });
    await expect(changeUserStatus(actor, target.id, UserStatus.ACTIVE)).resolves.toMatchObject({ status: UserStatus.ACTIVE });
    await expect(changeUserStatus(actor, admin.id, UserStatus.DISABLED)).rejects.toMatchObject({ code: "SELF_STATUS_CHANGE_FORBIDDEN" });

    const actions = await prisma!.auditLog.findMany({ where: { actorUserId: admin.id, action: { startsWith: "ADMIN_USER_" } }, select: { action: true } });
    expect(actions.map((item) => item.action)).toEqual(expect.arrayContaining(["ADMIN_USER_ROLE_UPDATED", "ADMIN_USER_DISABLED", "ADMIN_USER_ENABLED"]));
  });

  it("rejects invalid quota values before database mutation", async () => {
    const admin = await createTestAdmin(prisma!, "validation-actor");
    const target = await createTestUser(prisma!, "validation-target", 1);
    const actor = { id: admin.id, email: admin.email, role: UserRole.ADMIN };
    expect(() => quotaChangeSchema.parse({ operation: "INCREASE", value: 0 })).toThrow();
    expect(() => quotaChangeSchema.parse({ operation: "SET", value: -1 })).toThrow();
    expect(() => quotaChangeSchema.parse({ operation: "SET", value: 1.5 })).toThrow();
    expect(() => quotaChangeSchema.parse({ operation: "SET", value: "10" })).toThrow();
    await expect(changeUserQuota(actor, target.id, { operation: "INCREASE", value: 0 })).rejects.toThrow();
  });
});
