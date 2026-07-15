import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@prisma/client";
import { cleanupTestData, createTestAdmin, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

vi.mock("@/lib/permissions", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: vi.fn().mockResolvedValue(null), rateWindows: { tenMinutes: 600000 } }));
vi.mock("@/lib/stirling/pdf", () => ({
  compressPdfWithStirling: vi.fn(),
  rotatePdfWithStirling: vi.fn(),
  addTextWatermarkWithStirling: vi.fn(),
}));

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

async function importRoute() {
  const permissions = await import("@/lib/permissions");
  const stirling = await import("@/lib/stirling/pdf");
  const route = await import("@/app/api/pdf/advanced/route");
  return {
    requireUser: vi.mocked(permissions.requireUser),
    compress: vi.mocked(stirling.compressPdfWithStirling),
    rotate: vi.mocked(stirling.rotatePdfWithStirling),
    watermark: vi.mocked(stirling.addTextWatermarkWithStirling),
    POST: route.POST,
  };
}

function requestFor(key: string, operation: "compress" | "rotate" | "watermark", values: Record<string, string> = {}) {
  const form = new FormData();
  form.append("file", new File([Buffer.from("%PDF-1.4\n%test")], "source.pdf", { type: "application/pdf" }));
  form.append("operation", operation);
  form.append("idempotencyKey", key);
  Object.entries(values).forEach(([name, value]) => form.append(name, value));
  return new Request("http://localhost/api/pdf/advanced", { method: "POST", body: form });
}

describeDb("Stirling PDF advanced route", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("creates the complete task records for PDF compression", async () => {
    const { requireUser, compress, POST } = await importRoute();
    const user = await createTestUser(prisma!, "stirling-compress", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    compress.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%compressed")));

    const response = await POST(requestFor("stirling-compress-123456", "compress"));
    expect(response.status).toBe(200);
    const task = await prisma!.toolTask.findFirstOrThrow({ where: { userId: user.id, taskName: "PDF compress" }, include: { files: true, usageRecords: true } });
    expect(task.status).toBe("SUCCESS");
    expect(task.files).toHaveLength(2);
    expect(task.usageRecords[0]).toMatchObject({ status: "SUCCESS", costQuota: 2 });
    expect(await prisma!.auditLog.count({ where: { action: "PDF_COMPRESS_SUCCESS", targetId: task.id } })).toBe(1);
  });

  it("validates rotation, sends safe parameters, and records a normal task", async () => {
    const { requireUser, rotate, POST } = await importRoute();
    const user = await createTestUser(prisma!, "stirling-rotate", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    rotate.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%rotated")));

    const response = await POST(requestFor("stirling-rotate-123456", "rotate", { angle: "270", range: "1-3,5" }));
    expect(response.status).toBe(200);
    expect(rotate).toHaveBeenCalledWith(expect.objectContaining({ angle: 270, pageNumbers: "1-3,5" }));
    await expect(POST(requestFor("stirling-rotate-invalid-123456", "rotate", { angle: "45" }))).resolves.toMatchObject({ status: 400 });
  });

  it("adds bounded text watermark and keeps ADMIN quota unchanged", async () => {
    const { requireUser, watermark, POST } = await importRoute();
    const admin = await createTestAdmin(prisma!, "stirling-watermark");
    requireUser.mockResolvedValue({ user: { ...admin, role: UserRole.ADMIN } as any, response: null });
    watermark.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\n%watermarked")));

    const response = await POST(requestFor("stirling-watermark-123456", "watermark", { text: "LingXi", opacity: "0.4", position: "BOTTOM_RIGHT" }));
    expect(response.status).toBe(200);
    expect(watermark).toHaveBeenCalledWith(expect.objectContaining({ text: "LingXi", opacity: 0.4, position: "BOTTOM_RIGHT" }));
    const task = await prisma!.toolTask.findFirstOrThrow({ where: { userId: admin.id, taskName: "PDF watermark" }, include: { usageRecords: true } });
    expect(task.usageRecords[0].costQuota).toBe(0);
    const quota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: admin.id } });
    expect(quota.remainingQuota).toBe(100);
    await expect(POST(requestFor("stirling-watermark-long-123456", "watermark", { text: "x".repeat(101) }))).resolves.toMatchObject({ status: 400 });
  });

  it("marks the task failed with a safe message when Stirling fails", async () => {
    const { requireUser, compress, POST } = await importRoute();
    const user = await createTestUser(prisma!, "stirling-failure", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    compress.mockRejectedValue(new Error("http://127.0.0.1:3002 Docker stack"));
    const response = await POST(requestFor("stirling-failure-123456", "compress"));
    const payload = await response.json();
    const task = await prisma!.toolTask.findFirstOrThrow({ where: { userId: user.id, taskName: "PDF compress" } });
    expect(response.status).toBe(400);
    expect(task.status).toBe("FAILED");
    expect(JSON.stringify(payload)).not.toMatch(/127\.0\.0\.1|Docker|stack/i);
  });
});
