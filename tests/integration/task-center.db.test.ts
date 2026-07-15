import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestUser, cleanupTestData, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";
import { getUserTaskDetail, listUserTasks, softDeleteUserTask } from "@/lib/task-center";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("user task center DB integration", () => {
  beforeEach(async () => cleanupTestData(prisma!));
  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("lists only own visible tasks and exposes protected success download URL", async () => {
    const owner = await createTestUser(prisma!, "task-center-owner", 10);
    const other = await createTestUser(prisma!, "task-center-other", 10);
    const task = await prisma!.toolTask.create({
      data: {
        userId: owner.id,
        toolType: "PDF",
        taskName: "TEST-task-center-success",
        status: "SUCCESS",
        costQuota: 2,
        completedAt: new Date(),
        files: { create: { userId: owner.id, kind: "OUTPUT", originalName: "result.pdf", safeName: "result.pdf", mimeType: "application/pdf", size: 12, path: "outputs/result.pdf" } },
      },
    });
    await prisma!.toolTask.create({ data: { userId: other.id, toolType: "PDF", taskName: "TEST-task-center-other", status: "SUCCESS", costQuota: 2 } });

    const list = await listUserTasks(owner.id);
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(task.id);
    expect(list[0].downloadUrl).toBe(`/api/tool-tasks/${task.id}/download`);
    await expect(getUserTaskDetail(task.id, other.id, "USER")).resolves.toBeNull();
  });

  it("soft hides history without deleting files, usage, or audit records", async () => {
    const owner = await createTestUser(prisma!, "task-center-delete", 10);
    const task = await prisma!.toolTask.create({
      data: {
        userId: owner.id,
        toolType: "DOCUMENT",
        taskName: "TEST-task-center-hide",
        status: "FAILED",
        errorMessage: "转换失败，请稍后重试",
        costQuota: 1,
        files: { create: { userId: owner.id, kind: "INPUT", originalName: "input.docx", safeName: "input.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size: 12, path: "uploads/input.docx" } },
        usageRecords: { create: { userId: owner.id, toolType: "DOCUMENT", toolName: "TEST document", costQuota: 1, status: "FAILED", message: "转换失败，请稍后重试" } },
      },
    });
    const hidden = await softDeleteUserTask(task.id, owner.id, owner.email, { ip: "test", userAgent: "test" });
    expect(hidden?.deletedAt).toBeTruthy();
    expect(await listUserTasks(owner.id)).toHaveLength(0);
    expect(await prisma!.toolTaskFile.count({ where: { taskId: task.id } })).toBe(1);
    expect(await prisma!.usageRecord.count({ where: { taskId: task.id } })).toBe(1);
    expect(await prisma!.auditLog.count({ where: { action: "USER_TASK_HISTORY_HIDDEN", targetId: task.id } })).toBe(1);
    await expect(getUserTaskDetail(task.id, owner.id, "USER")).resolves.toBeNull();
  });
});
