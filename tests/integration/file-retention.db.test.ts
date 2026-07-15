import { promises as fs } from "fs";
import path from "path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildRetentionDryRunReport, retentionAuditMetadata } from "@/lib/admin/file-retention";
import { writeAuditLog } from "@/lib/audit";
import { cleanupTestData, createTestAdmin, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;
const outputDir = path.join(process.cwd(), "storage", "outputs");

async function cleanupRetentionFiles() {
  try {
    const entries = await fs.readdir(outputDir);
    await Promise.all(entries.filter((name) => name.startsWith("TEST-retention-")).map((name) => fs.rm(path.join(outputDir, name), { force: true })));
  } catch {
    // Directory may not exist.
  }
}

async function createFileFixture(input: {
  suffix: string;
  taskStatus: "SUCCESS" | "FAILED" | "PENDING" | "PROCESSING";
  daysOld: number;
  governanceStatus?: "ACTIVE" | "REVIEW_REQUESTED" | "DELETED";
  writePhysical?: boolean;
}) {
  const user = await createTestUser(prisma!, `retention-${input.suffix}`);
  await fs.mkdir(outputDir, { recursive: true });
  const safeName = `TEST-retention-${input.suffix}.pdf`;
  const relativePath = `outputs/${safeName}`;
  const createdAt = new Date(Date.now() - input.daysOld * 86400000);
  if (input.writePhysical !== false) {
    await fs.writeFile(path.join(outputDir, safeName), Buffer.from("%PDF-1.4\n%retention\n"));
  }
  const task = await prisma!.toolTask.create({
    data: {
      userId: user.id,
      toolType: "PDF",
      taskName: `TEST-retention-${input.suffix}`,
      status: input.taskStatus,
      costQuota: 2,
      outputUrl: relativePath,
      createdAt,
      completedAt: input.taskStatus === "SUCCESS" ? createdAt : null,
      files: {
        create: {
          userId: user.id,
          kind: "OUTPUT",
          originalName: safeName,
          safeName,
          mimeType: "application/pdf",
          size: 20,
          path: relativePath,
          createdAt,
          governanceStatus: input.governanceStatus ?? "ACTIVE",
        },
      },
    },
    include: { files: true },
  });
  return { user, task, file: task.files[0], fullPath: path.join(outputDir, safeName) };
}

describeDb("file retention dry-run DB integration", () => {
  beforeEach(async () => {
    await cleanupTestData(prisma!);
    await cleanupRetentionFiles();
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await cleanupRetentionFiles();
    await disconnectTestPrisma();
  });

  it("classifies retention candidates and anomalies without deleting or mutating records", async () => {
    const reviewed = await createFileFixture({ suffix: "reviewed", taskStatus: "SUCCESS", daysOld: 1, governanceStatus: "REVIEW_REQUESTED" });
    const expiredSuccess = await createFileFixture({ suffix: "success-old", taskStatus: "SUCCESS", daysOld: 31 });
    await createFileFixture({ suffix: "success-new", taskStatus: "SUCCESS", daysOld: 2 });
    const expiredFailed = await createFileFixture({ suffix: "failed-old", taskStatus: "FAILED", daysOld: 8 });
    await createFileFixture({ suffix: "deleted", taskStatus: "SUCCESS", daysOld: 60, governanceStatus: "DELETED" });
    const missing = await createFileFixture({ suffix: "missing", taskStatus: "SUCCESS", daysOld: 2, writePhysical: false });

    const before = await prisma!.toolTaskFile.findMany({ where: { safeName: { startsWith: "TEST-retention-" } } });
    const report = await buildRetentionDryRunReport(new URLSearchParams("limit=20"));
    const after = await prisma!.toolTaskFile.findMany({ where: { safeName: { startsWith: "TEST-retention-" } } });

    expect(report.candidates.some((item) => item.fileId === reviewed.file.id && item.reasonCode === "REVIEW_REQUESTED")).toBe(true);
    expect(report.candidates.some((item) => item.fileId === expiredSuccess.file.id && item.reasonCode === "SUCCESS_OUTPUT_EXPIRED")).toBe(true);
    expect(report.candidates.some((item) => item.fileId === expiredFailed.file.id && item.reasonCode === "FAILED_OUTPUT_EXPIRED")).toBe(true);
    expect(report.candidates.some((item) => item.safeName === "TEST-retention-success-new.pdf")).toBe(false);
    expect(report.candidates.some((item) => item.safeName === "TEST-retention-deleted.pdf")).toBe(false);
    expect(report.anomalies.some((item) => item.fileId === missing.file.id && item.reasonCode === "MISSING_ON_DISK")).toBe(true);
    expect(report.summary.missingOnDiskCount).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(report)).not.toContain(process.cwd());

    for (const item of before) {
      const next = after.find((row) => row.id === item.id);
      expect(next?.governanceStatus).toBe(item.governanceStatus);
      expect(next?.deletedAt).toEqual(item.deletedAt);
    }
    await expect(fs.access(expiredSuccess.fullPath)).resolves.toBeUndefined();
  });

  it("supports reason and risk filters plus limit", async () => {
    await createFileFixture({ suffix: "filter-a", taskStatus: "SUCCESS", daysOld: 45 });
    await createFileFixture({ suffix: "filter-b", taskStatus: "FAILED", daysOld: 10 });

    const reasonReport = await buildRetentionDryRunReport(new URLSearchParams("reasonCode=FAILED_OUTPUT_EXPIRED&limit=1"));
    expect(reasonReport.candidates).toHaveLength(1);
    expect(reasonReport.candidates[0].reasonCode).toBe("FAILED_OUTPUT_EXPIRED");

    const riskReport = await buildRetentionDryRunReport(new URLSearchParams("riskLevel=MEDIUM"));
    expect(riskReport.candidates.every((item) => item.riskLevel === "MEDIUM")).toBe(true);
  });

  it("writes audit metadata without absolute paths", async () => {
    const admin = await createTestAdmin(prisma!, "retention-audit");
    await createFileFixture({ suffix: "audit", taskStatus: "SUCCESS", daysOld: 40 });
    const report = await buildRetentionDryRunReport(new URLSearchParams("limit=5"));

    await writeAuditLog({
      actorUserId: admin.id,
      actorEmail: admin.email,
      action: "STORAGE_RETENTION_DRY_RUN_VIEWED",
      targetType: "Storage",
      metadata: retentionAuditMetadata(report),
    });

    const log = await prisma!.auditLog.findFirstOrThrow({ where: { actorUserId: admin.id, action: "STORAGE_RETENTION_DRY_RUN_VIEWED" } });
    expect(JSON.stringify(log.metadata)).not.toContain(process.cwd());
    expect((log.metadata as { candidateCount?: number }).candidateCount).toBeGreaterThanOrEqual(1);
  });
});
