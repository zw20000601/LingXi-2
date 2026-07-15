import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fail } from "@/lib/response";
import { cleanupTestData, createTestAdmin, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

vi.mock("@/lib/permissions", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue(null),
  rateWindows: { tenMinutes: 600000 },
}));

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

async function importRoutes() {
  const permissions = await import("@/lib/permissions");
  const policyRoute = await import("@/app/api/admin/storage/retention/policy/route");
  const historyRoute = await import("@/app/api/admin/storage/retention/policy/history/route");
  const auditRoute = await import("@/app/api/admin/audit-logs/route");
  return {
    requireAdmin: vi.mocked(permissions.requireAdmin),
    policyPatch: policyRoute.PATCH,
    historyGet: historyRoute.GET,
    auditGet: auditRoute.GET,
  };
}

function authResponse(status: number, code: string) {
  return fail(code, status, code);
}

const firstPolicy = {
  successOutputRetentionDays: 20,
  failedOutputRetentionDays: 5,
  tmpRetentionHours: 24,
  staleProcessingHours: 24,
  maxDryRunLimit: 100,
  maxExportLimit: 500,
};

const secondPolicy = {
  ...firstPolicy,
  successOutputRetentionDays: 40,
  maxExportLimit: 900,
};

describeDb("admin retention policy history routes", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("enforces history permissions, pagination, ordering, and safe serialization", async () => {
    const { requireAdmin, policyPatch, historyGet } = await importRoutes();
    const admin = await createTestAdmin(prisma!, "history-route");

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    expect((await policyPatch(new Request("http://localhost/api/admin/storage/retention/policy", { method: "PATCH", body: JSON.stringify(firstPolicy) }))).status).toBe(200);
    await new Promise((resolve) => setTimeout(resolve, 5));
    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    expect((await policyPatch(new Request("http://localhost/api/admin/storage/retention/policy", { method: "PATCH", body: JSON.stringify(secondPolicy) }))).status).toBe(200);

    await prisma!.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorEmail: admin.email,
        action: "STORAGE_RETENTION_DRY_RUN_VIEWED",
        targetType: "Storage",
        metadata: { storagePath: process.cwd(), sessionToken: "secret-token" },
      },
    });
    await prisma!.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorEmail: admin.email,
        action: "RETENTION_POLICY_UPDATED",
        targetType: "RetentionPolicy",
        metadata: { unsafePath: process.cwd() },
      },
    });

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(401, "UNAUTHORIZED") });
    expect((await historyGet(new Request("http://localhost/api/admin/storage/retention/policy/history"))).status).toBe(401);

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(403, "FORBIDDEN") });
    expect((await historyGet(new Request("http://localhost/api/admin/storage/retention/policy/history"))).status).toBe(403);

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const response = await historyGet(new Request("http://localhost/api/admin/storage/retention/policy/history?page=1&pageSize=2"));
    const payload = await response.json();
    const text = JSON.stringify(payload);

    expect(response.status).toBe(200);
    expect(payload.success).toBe(true);
    expect(payload.data.items).toHaveLength(2);
    expect(payload.data.items.every((item: { action: string }) => item.action === "RETENTION_POLICY_UPDATED")).toBe(true);
    expect(new Date(payload.data.items[0].createdAt).getTime()).toBeGreaterThanOrEqual(new Date(payload.data.items[1].createdAt).getTime());
    expect(payload.data.pagination.pageSize).toBe(2);
    expect(payload.data.pagination.total).toBe(3);
    expect(text).not.toContain(process.cwd());
    expect(text).not.toContain("secret-token");
    expect(text).not.toContain("apiKey");

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    expect((await historyGet(new Request("http://localhost/api/admin/storage/retention/policy/history?page=0"))).status).toBe(400);
    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    expect((await historyGet(new Request("http://localhost/api/admin/storage/retention/policy/history?dateFrom=not-a-date"))).status).toBe(400);
  });

  it("filters audit logs by retention actions, actor, target, and rejects invalid dates", async () => {
    const { requireAdmin, auditGet } = await importRoutes();
    const admin = await createTestAdmin(prisma!, "history-audit");
    await prisma!.auditLog.createMany({
      data: [
        { actorUserId: admin.id, actorEmail: admin.email, action: "RETENTION_POLICY_UPDATED", targetType: "RetentionPolicy", metadata: { changedFields: ["maxExportLimit"] } },
        { actorUserId: admin.id, actorEmail: admin.email, action: "STORAGE_RETENTION_DRY_RUN_VIEWED", targetType: "Storage", metadata: { candidateCount: 1 } },
        { actorUserId: admin.id, actorEmail: admin.email, action: "STORAGE_RETENTION_DRY_RUN_EXPORTED", targetType: "Storage", metadata: { candidateCount: 1 } },
        { actorUserId: admin.id, actorEmail: admin.email, action: "TEST_OTHER_ACTION", targetType: "Other", metadata: { apiKey: "secret", absolutePath: process.cwd() } },
      ],
    });

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const policyResponse = await auditGet(new Request("http://localhost/api/admin/audit-logs?action=RETENTION_POLICY_UPDATED&pageSize=5"));
    const policyPayload = await policyResponse.json();
    expect(policyResponse.status).toBe(200);
    expect(policyPayload.data.items).toHaveLength(1);
    expect(policyPayload.data.items[0].action).toBe("RETENTION_POLICY_UPDATED");
    expect(JSON.stringify(policyPayload)).not.toContain(process.cwd());
    expect(JSON.stringify(policyPayload)).not.toContain("secret");

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const exported = await auditGet(new Request("http://localhost/api/admin/audit-logs?action=STORAGE_RETENTION_DRY_RUN_EXPORTED&targetType=Storage&actorEmail=history-audit"));
    const exportedPayload = await exported.json();
    expect(exported.status).toBe(200);
    expect(exportedPayload.data.items).toHaveLength(1);
    expect(exportedPayload.data.items[0].action).toBe("STORAGE_RETENTION_DRY_RUN_EXPORTED");

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(403, "FORBIDDEN") });
    expect((await auditGet(new Request("http://localhost/api/admin/audit-logs?action=RETENTION_POLICY_UPDATED"))).status).toBe(403);

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    expect((await auditGet(new Request("http://localhost/api/admin/audit-logs?dateTo=bad-date"))).status).toBe(400);
  });
});
