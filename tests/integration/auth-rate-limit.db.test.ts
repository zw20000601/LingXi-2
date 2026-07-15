import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cleanupTestData, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";
import { writeAuditLog } from "@/lib/audit";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("auth and rate limit DB integration", () => {
  beforeEach(async () => {
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("login success and failure audit logs do not contain passwords or session tokens", async () => {
    const user = await createTestUser(prisma!, "auth-audit");
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "AUTH_LOGIN_SUCCESS", metadata: { method: "password" } });
    await writeAuditLog({ actorEmail: user.email, action: "AUTH_LOGIN_FAILED", metadata: { reason: "bad_credentials" } });

    const logs = await prisma!.auditLog.findMany({ where: { actorEmail: user.email } });
    const raw = JSON.stringify(logs);
    expect(raw).not.toContain("User123456");
    expect(raw).not.toContain("session");
    expect(logs.map((log) => log.action).sort()).toEqual(["AUTH_LOGIN_FAILED", "AUTH_LOGIN_SUCCESS"]);
  });

  it("rate limit audit event can be persisted with safe metadata", async () => {
    const user = await createTestUser(prisma!, "rate-limit");
    await writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "RATE_LIMIT_BLOCKED",
      metadata: { key: `login:test-ip`, limit: 5, windowMs: 600000 },
    });
    const log = await prisma!.auditLog.findFirstOrThrow({ where: { action: "RATE_LIMIT_BLOCKED", actorUserId: user.id } });
    expect(JSON.stringify(log.metadata)).not.toContain("password");
    expect(log.action).toBe("RATE_LIMIT_BLOCKED");
  });
});
