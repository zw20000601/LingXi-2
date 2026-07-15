import { promises as fs } from "fs";
import path from "path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fail } from "@/lib/response";
import { cleanupTestData, createTestAdmin, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

vi.mock("@/lib/permissions", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue(null),
  rateWindows: { tenMinutes: 600000 },
}));

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;
const outputDir = path.join(process.cwd(), "storage", "outputs");

async function importRoutes() {
  const permissions = await import("@/lib/permissions");
  const policyRoute = await import("@/app/api/admin/storage/retention/policy/route");
  const dryRunRoute = await import("@/app/api/admin/storage/retention/dry-run/route");
  const exportRoute = await import("@/app/api/admin/storage/retention/export.csv/route");
  return {
    requireAdmin: vi.mocked(permissions.requireAdmin),
    policyGet: policyRoute.GET,
    policyPatch: policyRoute.PATCH,
    dryRunGet: dryRunRoute.GET,
    exportGet: exportRoute.GET,
  };
}

function authResponse(status: number, code: string) {
  return fail(code, status, code);
}

async function cleanupPolicyRouteFiles() {
  try {
    const entries = await fs.readdir(outputDir);
    await Promise.all(entries.filter((name) => name.startsWith("TEST-policy-route-")).map((name) => fs.rm(path.join(outputDir, name), { force: true })));
  } catch {
    // storage may not exist.
  }
}

async function createSuccessOutput(daysOld: number) {
  const user = await createTestUser(prisma!, `policy-route-${daysOld}`);
  await fs.mkdir(outputDir, { recursive: true });
  const safeName = `TEST-policy-route-${daysOld}.pdf`;
  const relativePath = `outputs/${safeName}`;
  const createdAt = new Date(Date.now() - daysOld * 86400000);
  await fs.writeFile(path.join(outputDir, safeName), Buffer.from("%PDF-1.4\n%policy\n"));
  const task = await prisma!.toolTask.create({
    data: {
      userId: user.id,
      toolType: "PDF",
      taskName: `TEST-policy-route-${daysOld}`,
      status: "SUCCESS",
      costQuota: 2,
      outputUrl: relativePath,
      createdAt,
      completedAt: createdAt,
      files: {
        create: {
          userId: user.id,
          kind: "OUTPUT",
          originalName: safeName,
          safeName,
          mimeType: "application/pdf",
          size: 30,
          path: relativePath,
          createdAt,
        },
      },
    },
    include: { files: true },
  });
  return { task, file: task.files[0], fullPath: path.join(outputDir, safeName), safeName };
}

const validPolicy = {
  successOutputRetentionDays: 10,
  failedOutputRetentionDays: 3,
  tmpRetentionHours: 12,
  staleProcessingHours: 12,
  maxDryRunLimit: 40,
  maxExportLimit: 80,
};

describeDb("admin retention policy route behavior", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await cleanupTestData(prisma!);
    await cleanupPolicyRouteFiles();
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await cleanupPolicyRouteFiles();
    await disconnectTestPrisma();
  });

  it("enforces GET/PATCH permissions and rejects invalid policy input", async () => {
    const { requireAdmin, policyGet, policyPatch } = await importRoutes();
    const admin = await createTestAdmin(prisma!, "policy-route-permission");

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(401, "UNAUTHORIZED") });
    expect((await policyGet(new Request("http://localhost/api/admin/storage/retention/policy"))).status).toBe(401);

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(403, "FORBIDDEN") });
    expect((await policyGet(new Request("http://localhost/api/admin/storage/retention/policy"))).status).toBe(403);

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const getResponse = await policyGet(new Request("http://localhost/api/admin/storage/retention/policy"));
    const getPayload = await getResponse.json();
    expect(getResponse.status).toBe(200);
    expect(getPayload.data.policy.successOutputRetentionDays).toBe(30);

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(401, "UNAUTHORIZED") });
    expect((await policyPatch(new Request("http://localhost/api/admin/storage/retention/policy", { method: "PATCH", body: JSON.stringify(validPolicy) }))).status).toBe(401);

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(403, "FORBIDDEN") });
    expect((await policyPatch(new Request("http://localhost/api/admin/storage/retention/policy", { method: "PATCH", body: JSON.stringify(validPolicy) }))).status).toBe(403);

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const invalid = await policyPatch(new Request("http://localhost/api/admin/storage/retention/policy", {
      method: "PATCH",
      body: JSON.stringify({ ...validPolicy, successOutputRetentionDays: "10" }),
    }));
    expect(invalid.status).toBe(400);
  });

  it("updates policy, writes audit log, and makes dry-run plus CSV use the new values", async () => {
    const { requireAdmin, policyPatch, dryRunGet, exportGet } = await importRoutes();
    const admin = await createTestAdmin(prisma!, "policy-route-update");
    const fixture = await createSuccessOutput(20);

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const patchResponse = await policyPatch(new Request("http://localhost/api/admin/storage/retention/policy", {
      method: "PATCH",
      body: JSON.stringify(validPolicy),
    }));
    const patchPayload = await patchResponse.json();
    expect(patchResponse.status).toBe(200);
    expect(patchPayload.success).toBe(true);
    expect(patchPayload.data.policy.successOutputRetentionDays).toBe(10);

    const dbPolicy = await prisma!.retentionPolicy.findUniqueOrThrow({ where: { name: "default" } });
    expect(dbPolicy.successOutputRetentionDays).toBe(10);
    expect(dbPolicy.updatedByUserId).toBe(admin.id);

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const dryRunResponse = await dryRunGet(new Request("http://localhost/api/admin/storage/retention/dry-run?reasonCode=SUCCESS_OUTPUT_EXPIRED&limit=10"));
    const dryRunPayload = await dryRunResponse.json();
    expect(dryRunResponse.status).toBe(200);
    expect(dryRunPayload.data.policy.successOutputRetentionDays).toBe(10);
    expect(dryRunPayload.data.candidates.some((item: { safeName: string }) => item.safeName === fixture.safeName)).toBe(true);

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const exportResponse = await exportGet(new Request("http://localhost/api/admin/storage/retention/export.csv?reasonCode=SUCCESS_OUTPUT_EXPIRED&limit=10"));
    const csv = await exportResponse.text();
    expect(exportResponse.status).toBe(200);
    expect(csv).toContain(fixture.safeName);
    expect(csv).not.toContain(process.cwd());

    const afterFile = await prisma!.toolTaskFile.findUniqueOrThrow({ where: { id: fixture.file.id } });
    expect(afterFile.governanceStatus).toBe("ACTIVE");
    expect(afterFile.deletedAt).toBeNull();
    await expect(fs.access(fixture.fullPath)).resolves.toBeUndefined();

    const audit = await prisma!.auditLog.findFirst({ where: { actorUserId: admin.id, action: "RETENTION_POLICY_UPDATED" } });
    expect(audit).toBeTruthy();
    expect(JSON.stringify(audit?.metadata)).not.toContain(process.cwd());
  });
});
