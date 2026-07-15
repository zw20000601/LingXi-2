import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { listRetentionPolicyHistory, updateActiveRetentionPolicy } from "@/lib/admin/retention-policy";
import { cleanupTestData, createTestAdmin, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("retention policy history DB integration", () => {
  beforeEach(async () => {
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("lists retention policy updates from AuditLog with safe fallback metadata", async () => {
    const admin = await createTestAdmin(prisma!, "history-db");
    await updateActiveRetentionPolicy({
      successOutputRetentionDays: 15,
      failedOutputRetentionDays: 4,
      tmpRetentionHours: 18,
      staleProcessingHours: 18,
      maxDryRunLimit: 100,
      maxExportLimit: 500,
    }, { id: admin.id, email: admin.email });

    await prisma!.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorEmail: admin.email,
        action: "RETENTION_POLICY_UPDATED",
        targetType: "RetentionPolicy",
        metadata: {
          rawPath: process.cwd(),
          token: "secret-token",
        },
      },
    });
    await prisma!.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorEmail: admin.email,
        action: "STORAGE_RETENTION_DRY_RUN_VIEWED",
        targetType: "Storage",
        metadata: { candidateCount: 1 },
      },
    });

    const history = await listRetentionPolicyHistory({ page: 1, pageSize: 10, actorEmail: "history-db" });
    const text = JSON.stringify(history);
    expect(history.items).toHaveLength(2);
    expect(history.items.every((item) => item.action === "RETENTION_POLICY_UPDATED")).toBe(true);
    expect(history.items[0].oldPolicy.successOutputRetentionDays).toBeGreaterThan(0);
    expect(history.pagination.total).toBe(2);
    expect(text).not.toContain(process.cwd());
    expect(text).not.toContain("secret-token");
  });
});
