import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cleanupTestData, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";
import { getTaskMonitoring, parseMonitoringRange } from "@/lib/admin/task-monitoring";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("task monitoring DB integration", () => {
  beforeEach(async () => cleanupTestData(prisma!));
  afterAll(async () => { await cleanupTestData(prisma!); await disconnectTestPrisma(); });

  it("aggregates real ToolTask records within the requested time range", async () => {
    const user = await createTestUser(prisma!, "monitoring");
    const inRange = new Date("2026-07-13T08:00:00.000Z");
    const outOfRange = new Date("2026-07-10T08:00:00.000Z");
    await prisma!.toolTask.createMany({ data: [
      { userId: user.id, toolType: "PDF", taskName: "TEST-PDF merge", status: "SUCCESS", costQuota: 2, createdAt: inRange, completedAt: new Date(inRange.getTime() + 1200) },
      { userId: user.id, toolType: "DOCUMENT", taskName: "TEST-Word to PDF", status: "FAILED", costQuota: 1, createdAt: new Date(inRange.getTime() + 1000), completedAt: new Date(inRange.getTime() + 3000) },
      { userId: user.id, toolType: "PDF", taskName: "TEST-old task", status: "SUCCESS", costQuota: 2, createdAt: outOfRange, completedAt: outOfRange },
    ] });

    const report = await getTaskMonitoring(new URLSearchParams({ from: "2026-07-13T00:00:00.000Z", to: "2026-07-13T23:59:59.999Z" }));
    expect(report.summary).toMatchObject({ total: 2, success: 1, failed: 1, successRate: 50, averageDurationMs: 1600 });
    expect(report.byTool).toEqual(expect.arrayContaining([
      expect.objectContaining({ toolName: "TEST-PDF merge", total: 1, success: 1, failed: 0 }),
      expect.objectContaining({ toolName: "TEST-Word to PDF", total: 1, success: 0, failed: 1 }),
    ]));
  });

  it("rejects invalid monitoring ranges", () => {
    expect(() => parseMonitoringRange(new URLSearchParams({ from: "not-a-date" }))).toThrow("开始时间 无效");
    expect(() => parseMonitoringRange(new URLSearchParams({ from: "2026-07-14", to: "2026-07-13" }))).toThrow("开始时间不能晚于结束时间");
  });
});
