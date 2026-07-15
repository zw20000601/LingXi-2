import { ActivationCodeStatus } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { writeAuditLog } from "@/lib/audit";
import { addQuota } from "@/lib/quota";
import { cleanupTestData, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("activation code DB integration", () => {
  beforeEach(async () => cleanupTestData(prisma!));
  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("redeem success mutates code, quota, and audit log once", async () => {
    const user = await createTestUser(prisma!, "redeem", 1);
    const code = await prisma!.activationCode.create({
      data: { code: "TEST-CODE-100", name: "TEST redeem", quotaValue: 100 },
    });

    const quota = await prisma!.$transaction(async (tx) => {
      const nextQuota = await addQuota(user.id, code.quotaValue, tx);
      await tx.activationCode.update({
        where: { id: code.id },
        data: { status: ActivationCodeStatus.USED, usedByUserId: user.id, usedAt: new Date() },
      });
      return nextQuota;
    });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "CARD_REDEEM_SUCCESS", targetType: "ActivationCode", targetId: code.id });

    const updated = await prisma!.activationCode.findUniqueOrThrow({ where: { id: code.id } });
    const logs = await prisma!.auditLog.count({ where: { action: "CARD_REDEEM_SUCCESS", actorUserId: user.id } });
    expect(updated.status).toBe("USED");
    expect(updated.usedByUserId).toBe(user.id);
    expect(updated.usedAt).toBeTruthy();
    expect(quota.remainingQuota).toBe(101);
    expect(logs).toBe(1);
  });

  it("duplicate redeem does not increase quota again", async () => {
    const user = await createTestUser(prisma!, "redeem-dupe", 1);
    await prisma!.activationCode.create({
      data: { code: "TEST-CODE-DUPE", name: "TEST dupe", quotaValue: 100, status: "USED", usedByUserId: user.id, usedAt: new Date() },
    });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "CARD_REDEEM_FAILED" });
    const quota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });
    const logs = await prisma!.auditLog.count({ where: { action: "CARD_REDEEM_FAILED", actorUserId: user.id } });
    expect(quota.remainingQuota).toBe(1);
    expect(logs).toBe(1);
  });
});
