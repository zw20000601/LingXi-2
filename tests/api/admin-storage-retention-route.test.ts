import { promises as fs } from "fs";
import path from "path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { escapeCsvCell } from "@/lib/admin/file-retention";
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
  const dryRunRoute = await import("@/app/api/admin/storage/retention/dry-run/route");
  const exportRoute = await import("@/app/api/admin/storage/retention/export.csv/route");
  const storageRoute = await import("@/app/api/admin/storage/route");
  return {
    requireAdmin: vi.mocked(permissions.requireAdmin),
    dryRunGet: dryRunRoute.GET,
    exportGet: exportRoute.GET,
    storageGet: storageRoute.GET,
  };
}

function authResponse(status: number, code: string) {
  return fail(code, status, code);
}

async function cleanupRouteFiles() {
  try {
    const entries = await fs.readdir(outputDir);
    await Promise.all(entries.filter((name) => name.startsWith("TEST-route-retention-") || name.startsWith("=SUM")).map((name) => fs.rm(path.join(outputDir, name), { force: true })));
  } catch {
    // storage may not exist yet.
  }
}

async function createRouteFileFixture(input: {
  suffix: string;
  safeName?: string;
  status?: "SUCCESS" | "FAILED";
  daysOld?: number;
  governanceStatus?: "ACTIVE" | "REVIEW_REQUESTED" | "DELETED";
}) {
  const user = await createTestUser(prisma!, `route-retention-${input.suffix}`);
  await fs.mkdir(outputDir, { recursive: true });
  const safeName = input.safeName ?? `TEST-route-retention-${input.suffix}.pdf`;
  const relativePath = `outputs/${safeName}`;
  const createdAt = new Date(Date.now() - (input.daysOld ?? 40) * 86400000);
  await fs.writeFile(path.join(outputDir, safeName), Buffer.from("%PDF-1.4\n%route-retention\n"));
  const task = await prisma!.toolTask.create({
    data: {
      userId: user.id,
      toolType: "PDF",
      taskName: `TEST-route-retention-${input.suffix}`,
      status: input.status ?? "SUCCESS",
      costQuota: 2,
      outputUrl: relativePath,
      createdAt,
      completedAt: input.status === "FAILED" ? null : createdAt,
      files: {
        create: {
          userId: user.id,
          kind: "OUTPUT",
          originalName: safeName,
          safeName,
          mimeType: "application/pdf",
          size: 25,
          path: relativePath,
          createdAt,
          governanceStatus: input.governanceStatus ?? "ACTIVE",
        },
      },
    },
    include: { files: true },
  });
  return { user, task, file: task.files[0], fullPath: path.join(outputDir, safeName) };
}

describeDb("admin storage retention route behavior", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await cleanupTestData(prisma!);
    await cleanupRouteFiles();
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await cleanupRouteFiles();
    await disconnectTestPrisma();
  });

  it("enforces dry-run permissions and returns route payload for admins", async () => {
    const { requireAdmin, dryRunGet } = await importRoutes();
    const admin = await createTestAdmin(prisma!, "route-dry-run");
    await createRouteFileFixture({ suffix: "review", governanceStatus: "REVIEW_REQUESTED", daysOld: 1 });

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(401, "UNAUTHORIZED") });
    expect((await dryRunGet(new Request("http://localhost/api/admin/storage/retention/dry-run"))).status).toBe(401);

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(403, "FORBIDDEN") });
    expect((await dryRunGet(new Request("http://localhost/api/admin/storage/retention/dry-run"))).status).toBe(403);

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const response = await dryRunGet(new Request("http://localhost/api/admin/storage/retention/dry-run?limit=1&reasonCode=REVIEW_REQUESTED"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.success).toBe(true);
    expect(payload.data.generatedAt).toBeTruthy();
    expect(payload.data.summary.candidateCount).toBeGreaterThanOrEqual(1);
    expect(payload.data.policy.successOutputRetentionDays).toBe(30);
    expect(payload.data.candidates).toHaveLength(1);
    expect(payload.data.candidates[0].reasonCode).toBe("REVIEW_REQUESTED");
    expect(JSON.stringify(payload)).not.toContain(process.cwd());

    const file = await prisma!.toolTaskFile.findFirstOrThrow({ where: { safeName: "TEST-route-retention-review.pdf" } });
    expect(file.governanceStatus).toBe("REVIEW_REQUESTED");
    expect(file.deletedAt).toBeNull();
    const audit = await prisma!.auditLog.findFirst({ where: { actorUserId: admin.id, action: "STORAGE_RETENTION_DRY_RUN_VIEWED" } });
    expect(audit).toBeTruthy();
  });

  it("keeps admin storage retentionSummary route-safe", async () => {
    const { requireAdmin, storageGet } = await importRoutes();
    const admin = await createTestAdmin(prisma!, "route-storage");
    await createRouteFileFixture({ suffix: "storage", daysOld: 45 });

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(403, "FORBIDDEN") });
    expect((await storageGet(new Request("http://localhost/api/admin/storage"))).status).toBe(403);

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const response = await storageGet(new Request("http://localhost/api/admin/storage"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data.storage.retentionSummary.candidateCount).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(payload)).not.toContain(process.cwd());
  });

  it("exports safe CSV with headers, escaping, filtering, and audit log", async () => {
    const { requireAdmin, exportGet } = await importRoutes();
    const admin = await createTestAdmin(prisma!, "route-export");
    const fixture = await createRouteFileFixture({
      suffix: "csv",
      safeName: "=SUM(1,2)-name.pdf",
      governanceStatus: "REVIEW_REQUESTED",
      daysOld: 1,
    });

    const before = await prisma!.toolTaskFile.findUniqueOrThrow({ where: { id: fixture.file.id } });

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(401, "UNAUTHORIZED") });
    expect((await exportGet(new Request("http://localhost/api/admin/storage/retention/export.csv"))).status).toBe(401);

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(403, "FORBIDDEN") });
    expect((await exportGet(new Request("http://localhost/api/admin/storage/retention/export.csv"))).status).toBe(403);

    requireAdmin.mockResolvedValueOnce({ user: admin, response: null });
    const response = await exportGet(new Request("http://localhost/api/admin/storage/retention/export.csv?reasonCode=REVIEW_REQUESTED&limit=5"));
    const csv = await response.text();
    const after = await prisma!.toolTaskFile.findUniqueOrThrow({ where: { id: fixture.file.id } });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/csv");
    expect(response.headers.get("Content-Disposition")).toContain("attachment;");
    expect(response.headers.get("Content-Disposition")).toContain("lingxi-retention-dry-run-");
    expect(csv).toContain("generatedAt,fileId,taskId,taskType,taskStatus,kind,safeName");
    expect(csv).toContain("\"'=SUM(1,2)-name.pdf\"");
    expect(escapeCsvCell('plain,"quoted"\nline')).toBe('"plain,""quoted""\nline"');
    expect(csv).not.toContain(process.cwd());
    expect(csv).not.toContain("storage/outputs");
    expect(csv).not.toContain("apiKeyEncrypted");
    expect(csv).not.toContain("lingxi_session");
    expect(after.governanceStatus).toBe(before.governanceStatus);
    expect(after.deletedAt).toBeNull();
    await expect(fs.access(fixture.fullPath)).resolves.toBeUndefined();

    const audit = await prisma!.auditLog.findFirst({ where: { actorUserId: admin.id, action: "STORAGE_RETENTION_DRY_RUN_EXPORTED" } });
    expect(audit).toBeTruthy();
    expect(JSON.stringify(audit?.metadata)).not.toContain(process.cwd());
  });
});
