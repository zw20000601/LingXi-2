import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TaskStatus, ToolTaskFileKind, ToolType } from "@prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { mergePdfBuffers } from "@/lib/pdf/merge";
import { splitPdfByRange } from "@/lib/pdf/split";
import { createStoredFileName, saveStorageFile } from "@/lib/pdf/storage";
import { consumeQuotaForTask } from "@/lib/quota";
import { cleanupTestData, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;
const mergedBytes = new Uint8Array([37, 80, 68, 70, 45, 77, 69, 82, 71, 69]);
const splitBytes = new Uint8Array([37, 80, 68, 70, 45, 83, 80, 76, 73, 84]);

vi.mock("@/lib/gotenberg/pdf", () => ({
  mergePdfsWithGotenberg: vi.fn().mockResolvedValue(mergedBytes),
  splitPdfWithGotenberg: vi.fn().mockResolvedValue(splitBytes),
}));

function makePdfBytes(label: string) {
  return new Uint8Array(Buffer.from(`%PDF-1.4\n%TEST-${label}\n`));
}

describeDb("PDF DB integration with Gotenberg adapter", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("merge creates one task, files, usage record, audit log, and charges once for duplicate key", async () => {
    const user = await createTestUser(prisma!, "pdf-merge", 10);
    const firstPdf = makePdfBytes("A");
    const secondPdf = makePdfBytes("B");

    const created = await consumeQuotaForTask({
      userId: user.id,
      toolType: ToolType.PDF,
      toolName: "PDF merge",
      taskName: "TEST-PDF-merge",
      costQuota: 2,
      idempotencyKey: "pdf-merge-key-123456",
      recordUsage: false,
    });

    await prisma!.toolTask.update({ where: { id: created.task.id }, data: { status: TaskStatus.PROCESSING } });
    const merged = await mergePdfBuffers([firstPdf, secondPdf]);
    const outputName = createStoredFileName("merged.pdf");
    const saved = await saveStorageFile("outputs", outputName, merged);

    await prisma!.toolTaskFile.createMany({
      data: [
        { taskId: created.task.id, userId: user.id, kind: ToolTaskFileKind.INPUT, originalName: "a.pdf", safeName: "a.pdf", mimeType: "application/pdf", size: firstPdf.byteLength, path: "uploads/test-a.pdf" },
        { taskId: created.task.id, userId: user.id, kind: ToolTaskFileKind.INPUT, originalName: "b.pdf", safeName: "b.pdf", mimeType: "application/pdf", size: secondPdf.byteLength, path: "uploads/test-b.pdf" },
        { taskId: created.task.id, userId: user.id, kind: ToolTaskFileKind.OUTPUT, originalName: "merged.pdf", safeName: outputName, mimeType: "application/pdf", size: merged.byteLength, path: saved.relativePath },
      ],
    });
    await prisma!.toolTask.update({ where: { id: created.task.id }, data: { status: TaskStatus.SUCCESS, outputUrl: saved.relativePath, completedAt: new Date() } });
    await prisma!.usageRecord.create({ data: { userId: user.id, toolType: ToolType.PDF, toolName: "PDF merge", costQuota: 2, status: TaskStatus.SUCCESS, message: "TEST PDF merge success" } });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "PDF_MERGE_SUCCESS", targetType: "ToolTask", targetId: created.task.id });

    const duplicate = await consumeQuotaForTask({
      userId: user.id,
      toolType: ToolType.PDF,
      toolName: "PDF merge",
      taskName: "TEST-PDF-merge",
      costQuota: 2,
      idempotencyKey: "pdf-merge-key-123456",
      recordUsage: false,
    });

    const gotenberg = await import("@/lib/gotenberg/pdf");
    const tasks = await prisma!.toolTask.findMany({ where: { userId: user.id, taskName: "TEST-PDF-merge" } });
    const files = await prisma!.toolTaskFile.findMany({ where: { taskId: created.task.id } });
    const records = await prisma!.usageRecord.findMany({ where: { userId: user.id, toolName: "PDF merge" } });
    const quota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });
    const logs = await prisma!.auditLog.count({ where: { action: "PDF_MERGE_SUCCESS", actorUserId: user.id } });

    expect(duplicate.duplicate).toBe(true);
    expect(duplicate.task.id).toBe(created.task.id);
    expect(tasks).toHaveLength(1);
    expect(files).toHaveLength(3);
    expect(records).toHaveLength(1);
    expect(quota.usedQuota).toBe(2);
    expect(quota.remainingQuota).toBe(8);
    expect(merged).toEqual(mergedBytes);
    expect(gotenberg.mergePdfsWithGotenberg).toHaveBeenCalledOnce();
    expect(logs).toBe(1);
  });

  it("split range creates output file and rejects invalid syntax before charging", async () => {
    const user = await createTestUser(prisma!, "pdf-split", 10);
    const sourcePdf = makePdfBytes("SOURCE");

    await expect(splitPdfByRange(sourcePdf, "0,2")).rejects.toThrow();

    const quotaBefore = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });
    const split = await splitPdfByRange(sourcePdf, "1-2,5");
    const created = await consumeQuotaForTask({
      userId: user.id,
      toolType: ToolType.PDF,
      toolName: "PDF split",
      taskName: "TEST-PDF-split",
      costQuota: 2,
      idempotencyKey: "pdf-split-key-123456",
      recordUsage: false,
    });

    const outputName = createStoredFileName("split.pdf");
    const saved = await saveStorageFile("outputs", outputName, split.bytes);
    await prisma!.toolTaskFile.create({ data: { taskId: created.task.id, userId: user.id, kind: ToolTaskFileKind.OUTPUT, originalName: "split.pdf", safeName: outputName, mimeType: "application/pdf", size: split.bytes.byteLength, path: saved.relativePath } });
    await prisma!.toolTask.update({ where: { id: created.task.id }, data: { status: TaskStatus.SUCCESS, outputUrl: saved.relativePath, completedAt: new Date() } });
    await prisma!.usageRecord.create({ data: { userId: user.id, toolType: ToolType.PDF, toolName: "PDF split", costQuota: 2, status: TaskStatus.SUCCESS, message: "TEST PDF split success" } });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "PDF_SPLIT_SUCCESS", targetType: "ToolTask", targetId: created.task.id });

    const gotenberg = await import("@/lib/gotenberg/pdf");
    const quotaAfter = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });
    const files = await prisma!.toolTaskFile.count({ where: { taskId: created.task.id, kind: ToolTaskFileKind.OUTPUT } });
    const records = await prisma!.usageRecord.count({ where: { userId: user.id, toolName: "PDF split" } });
    const logs = await prisma!.auditLog.count({ where: { action: "PDF_SPLIT_SUCCESS", actorUserId: user.id } });

    expect(quotaBefore.remainingQuota).toBe(10);
    expect(quotaAfter.remainingQuota).toBe(8);
    expect(split).toEqual({ bytes: splitBytes, pageNumbers: [1, 2, 5] });
    expect(gotenberg.splitPdfWithGotenberg).toHaveBeenCalledOnce();
    expect(files).toBe(1);
    expect(records).toBe(1);
    expect(logs).toBe(1);
  });
});
