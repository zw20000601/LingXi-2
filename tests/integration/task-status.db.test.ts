import { TaskStatus } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { canTransitionTaskStatus } from "@/lib/task-status";
import { writeAuditLog } from "@/lib/audit";
import { cleanupTestData, createTestAdmin, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("task status DB integration", () => {
  beforeEach(async () => cleanupTestData(prisma!));
  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("admin can follow valid status transitions and completedAt is set on success", async () => {
    const user = await createTestUser(prisma!, "task-owner");
    const admin = await createTestAdmin(prisma!, "task-admin");
    let task = await prisma!.toolTask.create({ data: { userId: user.id, toolType: "DOCUMENT", taskName: "TEST-status", status: "PENDING", costQuota: 1 } });

    expect(canTransitionTaskStatus(task.status, TaskStatus.PROCESSING)).toBe(true);
    task = await prisma!.toolTask.update({ where: { id: task.id }, data: { status: "PROCESSING" } });
    await writeAuditLog({ actorUserId: admin.id, actorEmail: admin.email, action: "TOOL_TASK_STATUS_UPDATED", targetType: "ToolTask", targetId: task.id, metadata: { from: "PENDING", to: "PROCESSING" } });

    expect(canTransitionTaskStatus(task.status, TaskStatus.SUCCESS)).toBe(true);
    task = await prisma!.toolTask.update({ where: { id: task.id }, data: { status: "SUCCESS", completedAt: new Date() } });
    await writeAuditLog({ actorUserId: admin.id, actorEmail: admin.email, action: "TOOL_TASK_STATUS_UPDATED", targetType: "ToolTask", targetId: task.id, metadata: { from: "PROCESSING", to: "SUCCESS" } });

    expect(task.completedAt).toBeTruthy();
    expect(canTransitionTaskStatus(task.status, TaskStatus.PROCESSING)).toBe(false);
    expect(await prisma!.auditLog.count({ where: { targetId: task.id, action: "TOOL_TASK_STATUS_UPDATED" } })).toBe(2);
  });
});
