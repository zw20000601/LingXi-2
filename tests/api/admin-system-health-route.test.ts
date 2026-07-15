import { describe, expect, it, vi } from "vitest";
import { fail } from "@/lib/response";

vi.mock("@/lib/permissions", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: vi.fn().mockResolvedValue(null), rateWindows: { tenMinutes: 600000 } }));
vi.mock("@/lib/audit", () => ({ getRequestMeta: vi.fn(() => ({ ip: "test" })), writeAuditLog: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/admin/system-health", () => ({
  getSystemHealth: vi.fn().mockResolvedValue({
    checkedAt: "2026-07-13T00:00:00.000Z",
    database: { reachable: true, latencyMs: 4, type: "PostgreSQL", version: "16", size: "12 MB", lastBackup: "unavailable" },
    gotenberg: { enabled: true, reachable: true, status: "up", latencyMs: 8 },
    storage: { accessible: true, writable: true, directories: [] },
    environment: { DATABASE_URL: "configured", GOTENBERG_URL: "configured" },
    disk: { status: "unsupported", freeBytes: null },
  }),
}));

function authResponse(status: number, code: string) {
  return fail(code, status, code);
}

describe("admin system health route", () => {
  it("requires an administrator and returns only safe health state", async () => {
    const permissions = await import("@/lib/permissions");
    const { GET } = await import("@/app/api/admin/system-health/route");
    const requireAdmin = vi.mocked(permissions.requireAdmin);

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(401, "UNAUTHORIZED") });
    expect((await GET(new Request("http://localhost/api/admin/system-health"))).status).toBe(401);

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(403, "FORBIDDEN") });
    expect((await GET(new Request("http://localhost/api/admin/system-health"))).status).toBe(403);

    requireAdmin.mockResolvedValueOnce({ user: { id: "admin", email: "admin@lingxi.local", role: "ADMIN" } as never, response: null });
    const response = await GET(new Request("http://localhost/api/admin/system-health"));
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.data.environment.DATABASE_URL).toBe("configured");
    expect(JSON.stringify(payload)).not.toContain("postgresql://");
    expect(JSON.stringify(payload)).not.toContain("127.0.0.1:3001");
  });
});
