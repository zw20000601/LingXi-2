import { promises as fs } from "fs";
import path from "path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  clearTaskFileReview,
  deleteTaskFileWithConfirmation,
  markTaskFileForReview,
  serializeTaskFile,
} from "@/lib/admin/file-governance";
import { cleanupTestData, createTestAdmin, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;
const testOutputDir = path.join(process.cwd(), "storage", "outputs");

async function cleanupGovernanceFiles() {
  try {
    const entries = await fs.readdir(testOutputDir);
    await Promise.all(
      entries
        .filter((name) => name.startsWith("TEST-file-governance-"))
        .map((name) => fs.rm(path.join(testOutputDir, name), { force: true })),
    );
  } catch {
    // Directory may not exist yet.
  }
}

async function createOutputFixture(suffix: string) {
  const user = await createTestUser(prisma!, `file-gov-${suffix}`);
  const admin = await createTestAdmin(prisma!, `file-gov-admin-${suffix}`);
  await fs.mkdir(testOutputDir, { recursive: true });
  const safeName = `TEST-file-governance-${suffix}.pdf`;
  const relativePath = `outputs/${safeName}`;
  const fullPath = path.join(testOutputDir, safeName);
  await fs.writeFile(fullPath, Buffer.from("%PDF-1.4\n%test\n"));
  const task = await prisma!.toolTask.create({
    data: {
      userId: user.id,
      toolType: "PDF",
      taskName: `TEST-file-governance-${suffix}`,
      status: "SUCCESS",
      costQuota: 2,
      outputUrl: relativePath,
      completedAt: new Date(),
      files: {
        create: {
          userId: user.id,
          kind: "OUTPUT",
          originalName: safeName,
          safeName,
          mimeType: "application/pdf",
          size: 16,
          path: relativePath,
        },
      },
    },
    include: { files: true },
  });
  return { user, admin, task, file: task.files[0], fullPath };
}

describeDb("file governance DB integration", () => {
  beforeEach(async () => {
    await cleanupTestData(prisma!);
    await cleanupGovernanceFiles();
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await cleanupGovernanceFiles();
    await disconnectTestPrisma();
  });

  it("admin can mark and clear file review without leaking absolute paths", async () => {
    const { admin, file } = await createOutputFixture("review");

    const marked = await markTaskFileForReview(file.id, admin, "TEST mark stale output");
    expect(marked?.governanceStatus).toBe("REVIEW_REQUESTED");
    expect(marked?.reviewReason).toBe("TEST mark stale output");
    expect(JSON.stringify(marked)).not.toContain(process.cwd());

    const cleared = await clearTaskFileReview(file.id, admin);
    expect(cleared?.governanceStatus).toBe("ACTIVE");
    expect(cleared?.reviewReason).toBeNull();

    const auditCount = await prisma!.auditLog.count({
      where: { targetId: file.id, action: { in: ["TASK_FILE_REVIEW_REQUESTED", "TASK_FILE_REVIEW_CLEARED"] } },
    });
    expect(auditCount).toBe(2);
  });

  it("rejects normal user role for review and delete operations", async () => {
    const { user, file } = await createOutputFixture("rbac");

    await expect(markTaskFileForReview(file.id, user, "nope")).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    await expect(
      deleteTaskFileWithConfirmation({
        fileId: file.id,
        actor: user,
        confirmText: "DELETE",
        reason: "nope",
      }),
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });

  it("requires DELETE confirmation and reason before deleting", async () => {
    const { admin, file, fullPath } = await createOutputFixture("confirm");

    await expect(
      deleteTaskFileWithConfirmation({
        fileId: file.id,
        actor: admin,
        confirmText: "WRONG",
        reason: "TEST wrong confirm",
      }),
    ).rejects.toMatchObject({ code: "FILE_DELETE_CONFIRMATION_REQUIRED" });
    await expect(fs.access(fullPath)).resolves.toBeUndefined();

    await expect(
      deleteTaskFileWithConfirmation({
        fileId: file.id,
        actor: admin,
        confirmText: "DELETE",
        reason: "",
      }),
    ).rejects.toMatchObject({ code: "FILE_DELETE_REASON_REQUIRED" });
  });

  it("deletes only output file, updates lifecycle fields, and blocks repeated delete", async () => {
    const { admin, file, fullPath } = await createOutputFixture("delete");
    await markTaskFileForReview(file.id, admin, "TEST ready delete");

    const deleted = await deleteTaskFileWithConfirmation({
      fileId: file.id,
      actor: admin,
      confirmText: "DELETE",
      reason: "TEST confirmed cleanup",
    });

    expect(deleted?.governanceStatus).toBe("DELETED");
    await expect(fs.access(fullPath)).rejects.toThrow();

    const row = await prisma!.toolTaskFile.findUniqueOrThrow({ where: { id: file.id } });
    expect(row.deletedAt).toBeTruthy();
    expect(row.deletedByUserId).toBe(admin.id);
    expect(row.deleteReason).toBe("TEST confirmed cleanup");
    expect(row.deleteConfirmedAt).toBeTruthy();

    await expect(
      deleteTaskFileWithConfirmation({
        fileId: file.id,
        actor: admin,
        confirmText: "DELETE",
        reason: "again",
      }),
    ).rejects.toMatchObject({ code: "FILE_ALREADY_DELETED" });

    const audit = await prisma!.auditLog.count({ where: { targetId: file.id, action: "TASK_FILE_DELETED" } });
    expect(audit).toBe(1);
  });

  it("blocks path traversal and keeps absolute paths out of serialized output", async () => {
    const { admin, file } = await createOutputFixture("path");
    await prisma!.toolTaskFile.update({ where: { id: file.id }, data: { path: "../outside.pdf" } });

    await expect(
      deleteTaskFileWithConfirmation({
        fileId: file.id,
        actor: admin,
        confirmText: "DELETE",
        reason: "TEST bad path",
      }),
    ).rejects.toMatchObject({ code: "FILE_PATH_INVALID" });

    const serialized = await serializeTaskFile(file.id);
    expect(JSON.stringify(serialized)).not.toContain(process.cwd());
    expect(serialized?.storagePath).toBe("[unsafe-path-hidden]");
  });
});
