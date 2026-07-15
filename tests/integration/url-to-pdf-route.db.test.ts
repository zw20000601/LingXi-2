import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fail } from "@/lib/response";
import { cleanupTestData, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

vi.mock("@/lib/permissions", () => ({
  requireUser: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue(null),
  rateWindows: { tenMinutes: 600000 },
}));

vi.mock("@/lib/gotenberg/url", () => ({
  convertUrlToPdfWithGotenberg: vi.fn(),
}));

vi.mock("@/lib/security/url-policy", async () => {
  const actual = await vi.importActual<typeof import("@/lib/security/url-policy")>("@/lib/security/url-policy");
  return {
    ...actual,
    validatePublicUrl: vi.fn(),
  };
});

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

async function importRoute() {
  const permissions = await import("@/lib/permissions");
  const gotenberg = await import("@/lib/gotenberg/url");
  const gotenbergErrors = await import("@/lib/gotenberg/errors");
  const policy = await import("@/lib/security/url-policy");
  const route = await import("@/app/api/pdf/from-url/route");
  return {
    requireUser: vi.mocked(permissions.requireUser),
    convertUrlToPdfWithGotenberg: vi.mocked(gotenberg.convertUrlToPdfWithGotenberg),
    validatePublicUrl: vi.mocked(policy.validatePublicUrl),
    GotenbergError: gotenbergErrors.GotenbergError,
    UrlPolicyError: policy.UrlPolicyError,
    POST: route.POST,
  };
}

function makeRequest(input: Record<string, unknown>, key = "url-to-pdf-test-key") {
  return new Request("http://localhost/api/pdf/from-url", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": key },
    body: JSON.stringify(input),
  });
}

describeDb("URL to PDF route", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("requires login and rejects forbidden URLs before creating tasks", async () => {
    const { requireUser, validatePublicUrl, UrlPolicyError, POST } = await importRoute();
    requireUser.mockResolvedValueOnce({ user: null, response: fail("login", 401, "UNAUTHORIZED") } as any);
    expect((await POST(makeRequest({ url: "https://example.com", orientation: "portrait", printBackground: true }))).status).toBe(401);

    const user = await createTestUser(prisma!, "url-forbidden", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    validatePublicUrl.mockRejectedValue(new UrlPolicyError("This address is not allowed", "URL_DNS_BLOCKED"));

    const response = await POST(makeRequest({ url: "http://127.0.0.1", orientation: "portrait", printBackground: true }, "url-forbidden-key"));
    const payload = await response.json();

    expect(response.status).toBe(400);
    expect(payload.error.code).toBe("PRIVATE_IP_NOT_ALLOWED");
    expect(payload.error.message).toBe("该地址不允许访问");
    await expect(prisma!.toolTask.count({ where: { userId: user.id } })).resolves.toBe(0);
  });

  it("returns localized controlled errors for URL policy failures", async () => {
    const { requireUser, validatePublicUrl, UrlPolicyError, POST } = await importRoute();
    const user = await createTestUser(prisma!, "url-policy-localized", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });

    const cases = [
      { code: "URL_PORT_BLOCKED", message: "仅支持默认的 HTTP 或 HTTPS 端口", url: "https://example.com:3000" },
      { code: "URL_HOST_BLOCKED", message: "该地址不允许访问", url: "http://localhost" },
      { code: "URL_IP_BLOCKED", message: "该地址不允许访问", url: "http://192.168.1.1" },
      { code: "URL_PROTOCOL_BLOCKED", message: "仅支持 HTTP 或 HTTPS 地址", url: "ftp://example.com" },
      { code: "URL_CREDENTIALS_BLOCKED", message: "该地址不允许包含账号或密码", url: "https://user:password@example.com" },
      { code: "URL_DNS_FAILED", message: "当前网页无法访问", url: "https://missing.example.test" },
    ];

    for (const item of cases) {
      validatePublicUrl.mockRejectedValueOnce(new UrlPolicyError("Only default HTTP/HTTPS ports are allowed", item.code));
      const response = await POST(makeRequest({ url: item.url, orientation: "portrait", printBackground: true }, `url-policy-${item.code}`));
      const payload = await response.json();
      const raw = JSON.stringify(payload);

      expect(response.status).toBe(400);
      expect(payload.error.message).toBe(item.message);
      expect(raw).not.toContain("Only default HTTP/HTTPS ports are allowed");
      expect(raw).not.toContain("127.0.0.1");
      expect(raw).not.toContain("Gotenberg");
      expect(raw).not.toContain("Docker");
      expect(raw).not.toContain("stack");
    }
  });

  it("converts URL through Gotenberg and creates task, output file, usage record, and audit log", async () => {
    const { requireUser, validatePublicUrl, convertUrlToPdfWithGotenberg, POST } = await importRoute();
    const user = await createTestUser(prisma!, "url-success", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    validatePublicUrl.mockResolvedValue({ normalizedUrl: "https://example.com/page?token=secret", hostname: "example.com", logUrl: "https://example.com/page" });
    convertUrlToPdfWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\nurl\n")));

    const response = await POST(makeRequest({ url: "https://example.com/page?token=secret", orientation: "landscape", printBackground: true }, "url-success-key"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data.downloadUrl).toContain("/api/tool-tasks/");
    expect(convertUrlToPdfWithGotenberg).toHaveBeenCalledWith({
      url: "https://example.com/page?token=secret",
      orientation: "landscape",
      printBackground: true,
    });

    const task = await prisma!.toolTask.findFirstOrThrow({ where: { userId: user.id }, include: { files: true } });
    const quota = await prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } });
    const usage = await prisma!.usageRecord.findFirstOrThrow({ where: { userId: user.id, taskId: task.id } });
    const auditRaw = JSON.stringify(await prisma!.auditLog.findMany({ where: { actorUserId: user.id } }));

    expect(task.status).toBe("SUCCESS");
    expect(task.inputUrl).toBe("https://example.com/page");
    expect(task.files.filter((file) => file.kind === "OUTPUT")).toHaveLength(1);
    expect(usage.status).toBe("SUCCESS");
    expect(quota.usedQuota).toBe(2);
    expect(auditRaw).not.toContain("token=secret");
    expect(auditRaw).not.toContain("127.0.0.1");
    expect(auditRaw).not.toContain("GOTENBERG_URL");
  });

  it("returns duplicate task without converting or charging twice", async () => {
    const { requireUser, validatePublicUrl, convertUrlToPdfWithGotenberg, POST } = await importRoute();
    const user = await createTestUser(prisma!, "url-duplicate", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    validatePublicUrl.mockResolvedValue({ normalizedUrl: "https://example.com/", hostname: "example.com", logUrl: "https://example.com/" });
    convertUrlToPdfWithGotenberg.mockResolvedValue(new Uint8Array(Buffer.from("%PDF-1.4\nurl\n")));

    const first = await POST(makeRequest({ url: "https://example.com", orientation: "portrait", printBackground: false }, "same-url-key"));
    const second = await POST(makeRequest({ url: "https://example.com", orientation: "portrait", printBackground: false }, "same-url-key"));

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(convertUrlToPdfWithGotenberg).toHaveBeenCalledTimes(1);
    await expect(prisma!.toolTask.count({ where: { userId: user.id } })).resolves.toBe(1);
    await expect(prisma!.usageRecord.count({ where: { userId: user.id, status: "SUCCESS" } })).resolves.toBe(1);
    await expect(prisma!.userQuota.findUniqueOrThrow({ where: { userId: user.id } })).resolves.toMatchObject({ usedQuota: 2, remainingQuota: 8 });
  });

  it("marks task failed with redacted errors when Gotenberg fails", async () => {
    const { requireUser, validatePublicUrl, convertUrlToPdfWithGotenberg, POST } = await importRoute();
    const user = await createTestUser(prisma!, "url-fail", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    validatePublicUrl.mockResolvedValue({ normalizedUrl: "https://example.com/", hostname: "example.com", logUrl: "https://example.com/" });
    convertUrlToPdfWithGotenberg.mockRejectedValue(new Error("failed via http://127.0.0.1:3001 at C:\\www\\wwwroot\\lingxi"));

    const response = await POST(makeRequest({ url: "https://example.com", orientation: "portrait", printBackground: true }, "url-fail-key"));
    const payload = await response.json();
    const task = await prisma!.toolTask.findFirstOrThrow({ where: { userId: user.id } });

    expect(response.status).toBe(400);
    expect(payload.error.code).toBe("CONVERSION_FAILED");
    expect(payload.error.message).toBe("网页转换失败，请稍后重试");
    expect(JSON.stringify(payload)).not.toContain("127.0.0.1");
    expect(JSON.stringify(payload)).not.toContain("wwwroot");
    expect(JSON.stringify(payload)).not.toContain("Gotenberg");
    expect(JSON.stringify(payload)).not.toContain("stack");
    expect(task.status).toBe("FAILED");
    expect(task.errorMessage ?? "").not.toContain("127.0.0.1");
    await expect(prisma!.usageRecord.count({ where: { userId: user.id, status: "FAILED" } })).resolves.toBe(1);
  });

  it("returns localized timeout errors without leaking Gotenberg details", async () => {
    const { requireUser, validatePublicUrl, convertUrlToPdfWithGotenberg, GotenbergError, POST } = await importRoute();
    const user = await createTestUser(prisma!, "url-timeout", 10);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    validatePublicUrl.mockResolvedValue({ normalizedUrl: "https://example.com/", hostname: "example.com", logUrl: "https://example.com/" });
    convertUrlToPdfWithGotenberg.mockRejectedValue(new GotenbergError("Gotenberg PDF service timed out at http://127.0.0.1:3001", "GOTENBERG_TIMEOUT"));

    const response = await POST(makeRequest({ url: "https://example.com", orientation: "portrait", printBackground: true }, "url-timeout-key"));
    const payload = await response.json();
    const raw = JSON.stringify(payload);

    expect(response.status).toBe(400);
    expect(payload.error.code).toBe("CONVERSION_TIMEOUT");
    expect(payload.error.message).toBe("网页转换超时，请稍后重试");
    expect(raw).not.toContain("Gotenberg");
    expect(raw).not.toContain("127.0.0.1");
    expect(raw).not.toContain("stack");
  });

  it("does not create a task when quota is insufficient", async () => {
    const { requireUser, validatePublicUrl, POST } = await importRoute();
    const user = await createTestUser(prisma!, "url-quota", 0);
    requireUser.mockResolvedValue({ user: user as any, response: null });
    validatePublicUrl.mockResolvedValue({ normalizedUrl: "https://example.com/", hostname: "example.com", logUrl: "https://example.com/" });

    const response = await POST(makeRequest({ url: "https://example.com", orientation: "portrait", printBackground: true }, "url-quota-key"));
    expect(response.status).toBe(402);
    await expect(prisma!.toolTask.count({ where: { userId: user.id } })).resolves.toBe(0);
  });
});
