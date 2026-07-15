import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanupTestData, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

vi.mock("@/lib/permissions", () => ({
  requireUser: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue(null),
  rateWindows: { tenMinutes: 600000 },
}));

vi.mock("@/lib/gotenberg/office", () => ({
  convertOfficeToPdfWithGotenberg: vi.fn(),
}));

vi.mock("@/lib/gotenberg/html", async () => {
  const actual = await vi.importActual<typeof import("@/lib/gotenberg/html")>("@/lib/gotenberg/html");
  return {
    ...actual,
    convertHtmlToPdfWithGotenberg: vi.fn(),
  };
});

vi.mock("@/lib/gotenberg/markdown", async () => {
  const actual = await vi.importActual<typeof import("@/lib/gotenberg/markdown")>("@/lib/gotenberg/markdown");
  return {
    ...actual,
    convertMarkdownToPdfWithGotenberg: vi.fn(),
  };
});

vi.mock("@/lib/gotenberg/images", () => ({
  convertImageToPdfWithGotenberg: vi.fn(),
  convertImagesToPdfWithGotenberg: vi.fn(),
}));

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

async function importConvertRoute() {
  const permissions = await import("@/lib/permissions");
  const gotenberg = await import("@/lib/gotenberg/office");
  const html = await import("@/lib/gotenberg/html");
  const markdown = await import("@/lib/gotenberg/markdown");
  const images = await import("@/lib/gotenberg/images");
  const route = await import("@/app/api/document/convert/route");
  return {
    requireUser: vi.mocked(permissions.requireUser),
    convertOfficeToPdfWithGotenberg: vi.mocked(gotenberg.convertOfficeToPdfWithGotenberg),
    convertHtmlToPdfWithGotenberg: vi.mocked(html.convertHtmlToPdfWithGotenberg),
    convertMarkdownToPdfWithGotenberg: vi.mocked(markdown.convertMarkdownToPdfWithGotenberg),
    convertImageToPdfWithGotenberg: vi.mocked(images.convertImageToPdfWithGotenberg),
    convertImagesToPdfWithGotenberg: vi.mocked(images.convertImagesToPdfWithGotenberg),
    POST: route.POST,
  };
}

function makeOfficeFile(name: string, type: string) {
  return new File([Buffer.from(`TEST ${name}`)], name, { type });
}

function makeConvertRequest(file: File, conversionType: string, key: string) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("conversionType", conversionType);
  formData.append("idempotencyKey", key);
  return new Request("http://localhost/api/document/convert", { method: "POST", body: formData });
}

function makeMultiImageRequest(files: File[], key: string) {
  const formData = new FormData();
  files.forEach((file) => formData.append("file", file));
  formData.append("conversionType", "image-to-pdf");
  formData.append("idempotencyKey", key);
  return new Request("http://localhost/api/document/convert", { method: "POST", body: formData });
}

describeDb("Office document conversion route with Gotenberg", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("converts Word, Excel, PPT, HTML, Markdown, and images through the existing task business loop", async () => {
    const { requireUser, convertOfficeToPdfWithGotenberg, convertHtmlToPdfWithGotenberg, convertMarkdownToPdfWithGotenberg, convertImagesToPdfWithGotenberg, POST } = await importConvertRoute();
    const user = await createTestUser(prisma!, "office-convert-success", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    convertOfficeToPdfWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%converted\n")));
    convertHtmlToPdfWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%html\n")));
    convertMarkdownToPdfWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%md\n")));
    convertImagesToPdfWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%image\n")));

    const cases = [
      ["report.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "word-to-pdf", 1],
      ["sheet.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "excel-to-pdf", 1],
      ["slides.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "ppt-to-pdf", 2],
      ["page.html", "text/html", "html-to-pdf", 1],
      ["notes.md", "text/markdown", "markdown-to-pdf", 1],
      ["image.png", "image/png", "image-to-pdf", 1],
    ] as const;

    for (const [name, type, conversionType] of cases) {
      const response = await POST(makeConvertRequest(makeOfficeFile(name, type), conversionType, `office-${conversionType}-success`));
      const payload = await response.json();
      expect(response.status).toBe(200);
      expect(payload.data.downloadUrl).toContain("/api/tool-tasks/");
    }

    const tasks = await prisma!.toolTask.findMany({ where: { userId: user.id }, include: { files: true }, orderBy: { createdAt: "asc" } });
    const usageCount = await prisma!.usageRecord.count({ where: { userId: user.id, status: "SUCCESS" } });
    const quota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });
    const auditCount = await prisma!.auditLog.count({ where: { actorUserId: user.id, action: "DOCUMENT_CONVERT_SUCCESS" } });

    expect(tasks).toHaveLength(6);
    expect(tasks.every((task) => task.status === "SUCCESS")).toBe(true);
    expect(tasks.every((task) => task.files.some((file) => file.kind === "INPUT") && task.files.some((file) => file.kind === "OUTPUT"))).toBe(true);
    expect(usageCount).toBe(6);
    expect(quota.usedQuota).toBe(7);
    expect(quota.remainingQuota).toBe(3);
    expect(auditCount).toBe(6);
  });

  it("converts multiple images into one task and one output PDF", async () => {
    const { requireUser, convertImagesToPdfWithGotenberg, POST } = await importConvertRoute();
    const user = await createTestUser(prisma!, "multi-image-convert", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    convertImagesToPdfWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%images\n")));

    const response = await POST(makeMultiImageRequest([
      makeOfficeFile("one.png", "image/png"),
      makeOfficeFile("two.jpg", "image/jpeg"),
      makeOfficeFile("three.webp", "image/webp"),
    ], "multi-image-success"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data.downloadUrl).toContain("/api/tool-tasks/");
    expect(convertImagesToPdfWithGotenberg).toHaveBeenCalledOnce();
    expect(convertImagesToPdfWithGotenberg.mock.calls[0][0]).toHaveLength(3);

    const task = await prisma!.toolTask.findFirstOrThrow({ where: { userId: user.id }, include: { files: true } });
    const usageCount = await prisma!.usageRecord.count({ where: { userId: user.id, taskId: task.id } });
    const outputCount = task.files.filter((file) => file.kind === "OUTPUT").length;

    expect(task.status).toBe("SUCCESS");
    expect(task.files.filter((file) => file.kind === "INPUT")).toHaveLength(3);
    expect(outputCount).toBe(1);
    expect(usageCount).toBe(1);
  });

  it("rejects too many images and oversized image batches before creating a task", async () => {
    const { requireUser, POST } = await importConvertRoute();
    const user = await createTestUser(prisma!, "multi-image-limits", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });

    const tooMany = Array.from({ length: 21 }, (_, index) => makeOfficeFile(`${index}.png`, "image/png"));
    const tooManyResponse = await POST(makeMultiImageRequest(tooMany, "too-many-images"));
    expect(tooManyResponse.status).toBe(400);

    const huge = new File([Buffer.alloc(51 * 1024 * 1024)], "huge.png", { type: "image/png" });
    const hugeResponse = await POST(makeMultiImageRequest([huge], "huge-images"));
    expect(hugeResponse.status).toBe(400);

    await expect(prisma!.toolTask.count({ where: { userId: user.id } })).resolves.toBe(0);
  });

  it("passes uploaded HTML as content and never treats URL-like text as a fetch target", async () => {
    const { requireUser, convertHtmlToPdfWithGotenberg, POST } = await importConvertRoute();
    const user = await createTestUser(prisma!, "html-no-url-fetch", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    convertHtmlToPdfWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%html\n")));

    const response = await POST(makeConvertRequest(makeOfficeFile("page.html", "text/html"), "html-to-pdf", "html-no-url-fetch"));

    expect(response.status).toBe(200);
    expect(convertHtmlToPdfWithGotenberg).toHaveBeenCalledOnce();
    expect(convertHtmlToPdfWithGotenberg.mock.calls[0][0]).not.toMatch(/^https?:\/\//);
  });

  it("rejects unsupported formats before creating a task", async () => {
    const { requireUser, POST } = await importConvertRoute();
    const user = await createTestUser(prisma!, "office-convert-unsupported", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });

    const response = await POST(makeConvertRequest(makeOfficeFile("notes.txt", "text/plain"), "word-to-pdf", "office-unsupported"));
    const payload = await response.json();

    expect(response.status).toBe(400);
    expect(payload.error.code).toBe("DOCUMENT_CONVERT_FAILED");
    await expect(prisma!.toolTask.count({ where: { userId: user.id } })).resolves.toBe(0);
  });

  it("marks task failed and redacts internal service details when conversion fails", async () => {
    const { requireUser, convertOfficeToPdfWithGotenberg, POST } = await importConvertRoute();
    const user = await createTestUser(prisma!, "office-convert-fail", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    convertOfficeToPdfWithGotenberg.mockRejectedValue(new Error("Gotenberg failed at http://127.0.0.1:3001/internal stack C:\\server\\path"));

    const response = await POST(makeConvertRequest(makeOfficeFile("report.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"), "word-to-pdf", "office-fail"));
    const payload = await response.json();

    expect(response.status).toBe(400);
    expect(JSON.stringify(payload)).not.toContain("127.0.0.1");
    expect(JSON.stringify(payload)).not.toContain("localhost:3001");

    const task = await prisma!.toolTask.findFirstOrThrow({ where: { userId: user.id } });
    const usage = await prisma!.usageRecord.findFirstOrThrow({ where: { userId: user.id, taskId: task.id } });
    const auditCount = await prisma!.auditLog.count({ where: { actorUserId: user.id, action: "DOCUMENT_CONVERT_FAILED" } });

    expect(task.status).toBe("FAILED");
    expect(task.errorMessage).not.toContain("127.0.0.1");
    expect(usage.status).toBe("FAILED");
    expect(auditCount).toBe(1);
  });
});
