import { ToolType } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cleanupTestData, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";
import { importQuotaModule } from "../helpers/test-imports";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("tool task DB integration", () => {
  beforeEach(async () => {
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("same userId + idempotencyKey returns original task and does not double charge", async () => {
    const user = await createTestUser(prisma!, "idem", 10);
    const { consumeQuotaForTask } = await importQuotaModule();

    const first = await consumeQuotaForTask({
      userId: user.id,
      toolType: ToolType.VIDEO,
      toolName: "视频工具",
      taskName: "TEST-idempotent-task",
      costQuota: 1,
      idempotencyKey: "idem-key-123456",
    });
    const second = await consumeQuotaForTask({
      userId: user.id,
      toolType: ToolType.VIDEO,
      toolName: "视频工具",
      taskName: "TEST-idempotent-task",
      costQuota: 1,
      idempotencyKey: "idem-key-123456",
    });

    const tasks = await prisma!.toolTask.findMany({ where: { userId: user.id } });
    const records = await prisma!.usageRecord.findMany({ where: { userId: user.id } });
    const quota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });

    expect(second.task.id).toBe(first.task.id);
    expect(second.duplicate).toBe(true);
    expect(tasks).toHaveLength(1);
    expect(records).toHaveLength(1);
    expect(quota.usedQuota).toBe(1);
    expect(quota.remainingQuota).toBe(9);
  });

  it("parallel same idempotencyKey does not double charge", async () => {
    const user = await createTestUser(prisma!, "parallel", 10);
    const { consumeQuotaForTask } = await importQuotaModule();

    const calls = Array.from({ length: 5 }).map(() =>
      consumeQuotaForTask({
        userId: user.id,
        toolType: ToolType.DOCUMENT,
        toolName: "文档转换",
        taskName: "TEST-parallel-task",
        costQuota: 1,
        idempotencyKey: "parallel-key-123456",
      }),
    );
    const results = await Promise.all(calls);
    const ids = new Set(results.map((result) => result.task.id));
    const tasks = await prisma!.toolTask.count({ where: { userId: user.id } });
    const records = await prisma!.usageRecord.count({ where: { userId: user.id } });
    const quota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });

    expect(ids.size).toBe(1);
    expect(tasks).toBe(1);
    expect(records).toBe(1);
    expect(quota.usedQuota).toBe(1);
    expect(quota.remainingQuota).toBe(9);
  });

  it("different idempotencyKey creates distinct tasks and charges each", async () => {
    const user = await createTestUser(prisma!, "different", 10);
    const { consumeQuotaForTask } = await importQuotaModule();

    await consumeQuotaForTask({ userId: user.id, toolType: ToolType.PPT, toolName: "PPT工具", taskName: "TEST-ppt-a", costQuota: 2, idempotencyKey: "ppt-key-a-123456" });
    await consumeQuotaForTask({ userId: user.id, toolType: ToolType.PPT, toolName: "PPT工具", taskName: "TEST-ppt-b", costQuota: 2, idempotencyKey: "ppt-key-b-123456" });

    const tasks = await prisma!.toolTask.count({ where: { userId: user.id } });
    const quota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });
    expect(tasks).toBe(2);
    expect(quota.usedQuota).toBe(4);
    expect(quota.remainingQuota).toBe(6);
  });

  it("insufficient quota does not create task and does not mutate quota", async () => {
    const user = await createTestUser(prisma!, "quota-empty", 0);
    const { consumeQuotaForTask } = await importQuotaModule();

    await expect(
      consumeQuotaForTask({
        userId: user.id,
        toolType: ToolType.PPT,
        toolName: "PPT工具",
        taskName: "TEST-no-quota",
        costQuota: 2,
        idempotencyKey: "no-quota-key-123456",
      }),
    ).rejects.toThrow("QUOTA_NOT_ENOUGH");

    const tasks = await prisma!.toolTask.count({ where: { userId: user.id } });
    const records = await prisma!.usageRecord.count({ where: { userId: user.id } });
    const quota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });
    expect(tasks).toBe(0);
    expect(records).toBe(0);
    expect(quota.usedQuota).toBe(0);
    expect(quota.remainingQuota).toBe(0);
  });
});
