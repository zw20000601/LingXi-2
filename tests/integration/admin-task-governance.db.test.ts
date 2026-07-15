import path from "path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getAdminTaskDetail, getStorageGovernanceSummary } from "@/lib/admin/task-governance";
import { cleanupTestData, createTestAdmin, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("admin task governance DB integration", () => {
  beforeEach(async () => {
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("returns task detail with files, usage records, audit logs, and safe storage paths", async () => {
    const user = await createTestUser(prisma!, "task-governance-user");
    await createTestAdmin(prisma!, "task-governance-admin");
    const task = await prisma!.toolTask.create({
      data: {
        userId: user.id,
        toolType: "PDF",
        taskName: "TEST-admin-task-detail",
        status: "SUCCESS",
        costQuota: 2,
        outputUrl: "outputs/test-output.pdf",
        completedAt: new Date(),
        files: {
          create: [
            {
              userId: user.id,
              kind: "INPUT",
              originalName: "input.pdf",
              safeName: "input-safe.pdf",
              mimeType: "application/pdf",
              size: 100,
              path: path.join(process.cwd(), "storage", "uploads", "secret-input.pdf"),
            },
            {
              userId: user.id,
              kind: "OUTPUT",
              originalName: "output.pdf",
              safeName: "output-safe.pdf",
              mimeType: "application/pdf",
              size: 200,
              path: "outputs/output-safe.pdf",
            },
          ],
        },
      },
    });
    await prisma!.usageRecord.create({
      data: {
        userId: user.id,
        taskId: task.id,
        toolType: "PDF",
        toolName: "PDF merge",
        costQuota: 2,
        status: "SUCCESS",
        message: "TEST usage linked to task",
      },
    });
    await prisma!.auditLog.create({
      data: {
        actorUserId: user.id,
        actorEmail: user.email,
        action: "TEST_PDF_MERGE_SUCCESS",
        targetType: "ToolTask",
        targetId: task.id,
      },
    });

    const detail = await getAdminTaskDetail(task.id);

    expect(detail?.id).toBe(task.id);
    expect(detail?.usageRecords[0]?.taskId).toBe(task.id);
    expect(detail?.auditLogs.some((log) => log.action === "TEST_PDF_MERGE_SUCCESS")).toBe(true);
    expect(detail?.files.some((file) => file.storagePath === "[unsafe-path-hidden]")).toBe(true);
    expect(JSON.stringify(detail)).not.toContain(process.cwd());
  });

  it("returns read-only storage governance without absolute local paths", async () => {
    const summary = await getStorageGovernanceSummary();

    expect(summary.policy).toContain("manual review");
    expect(summary.root).toBe("storage");
    expect(JSON.stringify(summary)).not.toContain(process.cwd());
    expect(summary.directories.map((dir) => dir.path)).toEqual(["storage/uploads", "storage/outputs", "storage/tmp"]);
  });
});
