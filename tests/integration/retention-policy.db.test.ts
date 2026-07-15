import { promises as fs } from "fs";
import path from "path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildRetentionDryRunCsv, buildRetentionDryRunReport } from "@/lib/admin/file-retention";
import { getActiveRetentionPolicy, updateActiveRetentionPolicy, validateRetentionPolicyInput } from "@/lib/admin/retention-policy";
import { cleanupTestData, createTestAdmin, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;
const outputDir = path.join(process.cwd(), "storage", "outputs");

async function cleanupRetentionPolicyFiles() {
  try {
    const entries = await fs.readdir(outputDir);
    await Promise.all(entries.filter((name) => name.startsWith("TEST-policy-db-")).map((name) => fs.rm(path.join(outputDir, name), { force: true })));
  } catch {
    // storage may not exist.
  }
}

async function createOutput(daysOld: number) {
  const user = await createTestUser(prisma!, `policy-db-${daysOld}`);
  await fs.mkdir(outputDir, { recursive: true });
  const safeName = `TEST-policy-db-${daysOld}.pdf`;
  const relativePath = `outputs/${safeName}`;
  const createdAt = new Date(Date.now() - daysOld * 86400000);
  await fs.writeFile(path.join(outputDir, safeName), Buffer.from("%PDF-1.4\n%policy-db\n"));
  const task = await prisma!.toolTask.create({
    data: {
      userId: user.id,
      toolType: "PDF",
      taskName: `TEST-policy-db-${daysOld}`,
      status: "SUCCESS",
      costQuota: 2,
      outputUrl: relativePath,
      createdAt,
      completedAt: createdAt,
      files: {
        create: {
          userId: user.id,
          kind: "OUTPUT",
          originalName: safeName,
          safeName,
          mimeType: "application/pdf",
          size: 42,
          path: relativePath,
          createdAt,
        },
      },
    },
    include: { files: true },
  });
  return { safeName, file: task.files[0], fullPath: path.join(outputDir, safeName) };
}

const nextPolicy = {
  successOutputRetentionDays: 10,
  failedOutputRetentionDays: 3,
  tmpRetentionHours: 12,
  staleProcessingHours: 12,
  maxDryRunLimit: 25,
  maxExportLimit: 50,
};

describeDb("retention policy DB integration", () => {
  beforeEach(async () => {
    await cleanupTestData(prisma!);
    await cleanupRetentionPolicyFiles();
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await cleanupRetentionPolicyFiles();
    await disconnectTestPrisma();
  });

  it("falls back to defaults when policy is missing and validates unsafe values", async () => {
    const policy = await getActiveRetentionPolicy();
    expect(policy.successOutputRetentionDays).toBe(30);
    expect(policy.failedOutputRetentionDays).toBe(7);
    expect(policy.tmpRetentionHours).toBe(24);
    expect(policy.staleProcessingHours).toBe(24);
    expect(policy.maxDryRunLimit).toBe(200);
    expect(policy.maxExportLimit).toBe(1000);

    expect(validateRetentionPolicyInput({ ...nextPolicy, successOutputRetentionDays: -1 }).success).toBe(false);
    expect(validateRetentionPolicyInput({ ...nextPolicy, failedOutputRetentionDays: 0 }).success).toBe(false);
    expect(validateRetentionPolicyInput({ ...nextPolicy, tmpRetentionHours: 1.5 }).success).toBe(false);
    expect(validateRetentionPolicyInput({ ...nextPolicy, maxExportLimit: 999999 }).success).toBe(false);
    expect(validateRetentionPolicyInput({ ...nextPolicy, maxDryRunLimit: "25" }).success).toBe(false);
  });

  it("persists policy, changes dry-run and CSV output, and does not mutate files", async () => {
    const admin = await createTestAdmin(prisma!, "policy-db-admin");
    const file = await createOutput(20);

    const beforeReport = await buildRetentionDryRunReport(new URLSearchParams("reasonCode=SUCCESS_OUTPUT_EXPIRED&limit=10"));
    expect(beforeReport.candidates.some((item) => item.safeName === file.safeName)).toBe(false);

    const updated = await updateActiveRetentionPolicy(nextPolicy, { id: admin.id, email: admin.email });
    expect(updated.successOutputRetentionDays).toBe(10);

    const dbPolicy = await prisma!.retentionPolicy.findUniqueOrThrow({ where: { name: "default" } });
    expect(dbPolicy.successOutputRetentionDays).toBe(10);
    expect(dbPolicy.updatedByUserId).toBe(admin.id);

    const afterReport = await buildRetentionDryRunReport(new URLSearchParams("reasonCode=SUCCESS_OUTPUT_EXPIRED&limit=10"));
    expect(afterReport.policy.successOutputRetentionDays).toBe(10);
    expect(afterReport.candidates.some((item) => item.safeName === file.safeName)).toBe(true);

    const csv = buildRetentionDryRunCsv(afterReport);
    expect(csv).toContain(file.safeName);
    expect(csv).not.toContain(process.cwd());

    const afterFile = await prisma!.toolTaskFile.findUniqueOrThrow({ where: { id: file.file.id } });
    expect(afterFile.governanceStatus).toBe("ACTIVE");
    expect(afterFile.deletedAt).toBeNull();
    await expect(fs.access(file.fullPath)).resolves.toBeUndefined();

    const audit = await prisma!.auditLog.findFirst({ where: { actorUserId: admin.id, action: "RETENTION_POLICY_UPDATED" } });
    expect(audit).toBeTruthy();
    expect(JSON.stringify(audit?.metadata)).not.toContain(process.cwd());
  });
});
