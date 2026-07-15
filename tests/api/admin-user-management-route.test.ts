import { describe, expect, it, vi } from "vitest";
import { fail } from "@/lib/response";

vi.mock("@/lib/permissions", () => ({ requireAdmin: vi.fn() }));

describe("admin user management route authorization", () => {
  it("returns admin authorization responses before any mutation", async () => {
    const permissions = await import("@/lib/permissions");
    const quota = await import("@/app/api/admin/users/[id]/quota/route");
    const role = await import("@/app/api/admin/users/[id]/role/route");
    const status = await import("@/app/api/admin/users/[id]/status/route");
    const routes = [quota.PATCH, role.PATCH, status.PATCH];

    for (const route of routes) {
      vi.mocked(permissions.requireAdmin).mockResolvedValueOnce({ user: null, response: fail("请先登录", 401, "UNAUTHORIZED") });
      expect((await route(new Request("http://localhost/api/admin/users/user/quota", { method: "PATCH", body: "{}" }), { params: { id: "user" } })).status).toBe(401);
      vi.mocked(permissions.requireAdmin).mockResolvedValueOnce({ user: null, response: fail("需要管理员权限", 403, "FORBIDDEN") });
      expect((await route(new Request("http://localhost/api/admin/users/user/quota", { method: "PATCH", body: "{}" }), { params: { id: "user" } })).status).toBe(403);
    }
  });
});
