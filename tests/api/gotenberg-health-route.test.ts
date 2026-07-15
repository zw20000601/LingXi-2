import { describe, expect, it, vi } from "vitest";
import { fail } from "@/lib/response";

vi.mock("@/lib/permissions", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockResolvedValue(null),
  rateWindows: { tenMinutes: 600000 },
}));

vi.mock("@/lib/gotenberg/client", () => ({
  checkGotenbergHealth: vi.fn().mockResolvedValue({ enabled: true, reachable: true, status: "200", latencyMs: 12 }),
}));

async function importRoute() {
  const permissions = await import("@/lib/permissions");
  const route = await import("@/app/api/admin/gotenberg/health/route");
  return { requireAdmin: vi.mocked(permissions.requireAdmin), GET: route.GET };
}

function authResponse(status: number, code: string) {
  return fail(code, status, code);
}

describe("admin Gotenberg health route", () => {
  it("enforces admin access and returns safe health payload", async () => {
    const { requireAdmin, GET } = await importRoute();
    const admin = { id: "admin-id", email: "admin@lingxi.local", role: "ADMIN" };

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(401, "UNAUTHORIZED") });
    expect((await GET(new Request("http://localhost/api/admin/gotenberg/health"))).status).toBe(401);

    requireAdmin.mockResolvedValueOnce({ user: null, response: authResponse(403, "FORBIDDEN") });
    expect((await GET(new Request("http://localhost/api/admin/gotenberg/health"))).status).toBe(403);

    requireAdmin.mockResolvedValueOnce({ user: admin as any, response: null });
    const response = await GET(new Request("http://localhost/api/admin/gotenberg/health"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data.reachable).toBe(true);
    expect(JSON.stringify(payload)).not.toContain("localhost:3001");
  });
});
