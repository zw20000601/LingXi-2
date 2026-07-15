import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanupTestData, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

vi.mock("@/lib/permissions", () => ({
  requireUser: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue(null),
  rateWindows: { tenMinutes: 600000 },
}));

vi.mock("@/lib/gotenberg/pdf", () => ({
  mergePdfsWithGotenberg: vi.fn(),
  splitPdfWithGotenberg: vi.fn(),
  getPdfPageCountWithGotenberg: vi.fn(),
}));

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

async function importMergeRoute() {
  const permissions = await import("@/lib/permissions");
  const gotenberg = await import("@/lib/gotenberg/pdf");
  const route = await import("@/app/api/pdf/merge/route");
  return {
    requireUser: vi.mocked(permissions.requireUser),
    mergePdfsWithGotenberg: vi.mocked(gotenberg.mergePdfsWithGotenberg),
    POST: route.POST,
  };
}

async function importSplitRoute() {
  const permissions = await import("@/lib/permissions");
  const gotenberg = await import("@/lib/gotenberg/pdf");
  const route = await import("@/app/api/pdf/split/route");
  return {
    requireUser: vi.mocked(permissions.requireUser),
    splitPdfWithGotenberg: vi.mocked(gotenberg.splitPdfWithGotenberg),
    getPdfPageCountWithGotenberg: vi.mocked(gotenberg.getPdfPageCountWithGotenberg),
    POST: route.POST,
  };
}

function makePdfFile(name: string) {
  return new File([Buffer.from(`%PDF-1.4\n%${name}\n`)], name, { type: "application/pdf" });
}

function makeMergeRequest(key: string) {
  const formData = new FormData();
  formData.append("files", makePdfFile("a.pdf"));
  formData.append("files", makePdfFile("b.pdf"));
  formData.append("idempotencyKey", key);
  return new Request("http://localhost/api/pdf/merge", { method: "POST", body: formData });
}

function makePageOperationRequest(key: string, operation: "extract" | "delete", range: string) {
  const formData = new FormData();
  formData.append("file", makePdfFile("source.pdf"));
  formData.append("mode", "range");
  formData.append("operation", operation);
  formData.append("range", range);
  formData.append("idempotencyKey", key);
  return new Request("http://localhost/api/pdf/split", { method: "POST", body: formData });
}

describeDb("PDF route integration with Gotenberg", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("merge route saves output and keeps business records when Gotenberg succeeds", async () => {
    const { requireUser, mergePdfsWithGotenberg, POST } = await importMergeRoute();
    const user = await createTestUser(prisma!, "gotenberg-merge-route", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    mergePdfsWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%merged\n")));

    const response = await POST(makeMergeRequest("gotenberg-route-success-123456"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data.downloadUrl).toContain("/api/tool-tasks/");
    expect(mergePdfsWithGotenberg).toHaveBeenCalledOnce();

    const task = await prisma!.toolTask.findFirstOrThrow({ where: { userId: user.id, taskName: "PDF merge" }, include: { files: true } });
    const usage = await prisma!.usageRecord.findFirstOrThrow({ where: { userId: user.id, taskId: task.id } });
    const quota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });
    const auditCount = await prisma!.auditLog.count({ where: { actorUserId: user.id, action: "PDF_MERGE_SUCCESS" } });

    expect(task.status).toBe("SUCCESS");
    expect(task.files.filter((file) => file.kind === "OUTPUT")).toHaveLength(1);
    expect(usage.status).toBe("SUCCESS");
    expect(quota.usedQuota).toBe(2);
    expect(quota.remainingQuota).toBe(8);
    expect(auditCount).toBe(1);
  });

  it("merge route marks task failed and does not leak Gotenberg URL when Gotenberg fails", async () => {
    const { requireUser, mergePdfsWithGotenberg, POST } = await importMergeRoute();
    const user = await createTestUser(prisma!, "gotenberg-merge-fail-route", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    mergePdfsWithGotenberg.mockRejectedValue(new Error("Gotenberg PDF service is unreachable"));

    const response = await POST(makeMergeRequest("gotenberg-route-fail-123456"));
    const payload = await response.json();

    expect(response.status).toBe(400);
    expect(JSON.stringify(payload)).not.toContain("127.0.0.1");
    expect(JSON.stringify(payload)).not.toContain("localhost:3001");

    const task = await prisma!.toolTask.findFirstOrThrow({ where: { userId: user.id, taskName: "PDF merge" } });
    const usage = await prisma!.usageRecord.findFirstOrThrow({ where: { userId: user.id, taskId: task.id } });
    const auditCount = await prisma!.auditLog.count({ where: { actorUserId: user.id, action: "PDF_MERGE_FAILED" } });

    expect(task.status).toBe("FAILED");
    expect(task.errorMessage).toContain("转换失败，请稍后重试");
    expect(usage.status).toBe("FAILED");
    expect(auditCount).toBe(1);
  });

  it("extracts selected pages through the standard task, quota, file, usage, and audit flow", async () => {
    const { requireUser, splitPdfWithGotenberg, getPdfPageCountWithGotenberg, POST } = await importSplitRoute();
    const user = await createTestUser(prisma!, "gotenberg-extract-route", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    getPdfPageCountWithGotenberg.mockResolvedValue(6);
    splitPdfWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%extract\n")));

    const response = await POST(makePageOperationRequest("gotenberg-extract-route-123456", "extract", "1-2,5"));
    const payload = await response.json();
    const task = await prisma!.toolTask.findFirstOrThrow({ where: { userId: user.id, taskName: "PDF page extract 1-2,5" }, include: { files: true } });
    const usage = await prisma!.usageRecord.findFirstOrThrow({ where: { taskId: task.id } });

    expect(response.status).toBe(200);
    expect(payload.data.downloadUrl).toBe(`/api/tool-tasks/${task.id}/download`);
    expect(splitPdfWithGotenberg).toHaveBeenCalledWith({ name: "input.pdf", bytes: expect.any(Uint8Array) }, "1-2,5");
    expect(task.status).toBe("SUCCESS");
    expect(task.files.filter((file) => file.kind === "INPUT")).toHaveLength(1);
    expect(task.files.filter((file) => file.kind === "OUTPUT")).toHaveLength(1);
    expect(usage).toMatchObject({ toolName: "PDF page extract", status: "SUCCESS", costQuota: 2 });
    expect(await prisma!.auditLog.count({ where: { action: "PDF_PAGE_EXTRACT_SUCCESS", targetId: task.id } })).toBe(1);
  });

  it("deletes selected pages by extracting the validated complement and refuses an empty PDF", async () => {
    const { requireUser, splitPdfWithGotenberg, getPdfPageCountWithGotenberg, POST } = await importSplitRoute();
    const user = await createTestUser(prisma!, "gotenberg-delete-route", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    getPdfPageCountWithGotenberg.mockResolvedValue(5);
    splitPdfWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%delete\n")));

    const response = await POST(makePageOperationRequest("gotenberg-delete-route-123456", "delete", "2,4"));
    expect(response.status).toBe(200);
    expect(splitPdfWithGotenberg).toHaveBeenCalledWith({ name: "input.pdf", bytes: expect.any(Uint8Array) }, "1,3,5");

    const emptyResponse = await POST(makePageOperationRequest("gotenberg-delete-empty-123456", "delete", "1-5"));
    const emptyPayload = await emptyResponse.json();
    expect(emptyResponse.status).toBe(400);
    expect(emptyPayload).toMatchObject({ code: "PDF_PAGE_DELETE_FAILED", message: "不能删除 PDF 的全部页面" });
    expect(await prisma!.toolTask.count({ where: { userId: user.id, taskName: { startsWith: "PDF page delete" } } })).toBe(1);
  });
});
