import { describe, expect, it, vi } from "vitest";
import { getSessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { fail } from "@/lib/response";

vi.mock("@/lib/permissions", () => ({
  requireAdmin: vi.fn(),
}));

describe("session cookie configuration", () => {
  it("uses path root and httpOnly lax cookie", () => {
    const options = getSessionCookieOptions(new Date("2030-01-01T00:00:00.000Z"));

    expect(options.path).toBe("/");
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.expires).toEqual(new Date("2030-01-01T00:00:00.000Z"));
  });

  it("allows COOKIE_SECURE to override production secure cookies for HTTP deployments", async () => {
    const originalCookieSecure = process.env.COOKIE_SECURE;
    vi.stubEnv("COOKIE_SECURE", "false");
    vi.stubEnv("NODE_ENV", "production");
    expect(getSessionCookieOptions().secure).toBe(false);

    vi.stubEnv("COOKIE_SECURE", "true");
    expect(getSessionCookieOptions().secure).toBe(true);

    vi.unstubAllEnvs();
    if (originalCookieSecure === undefined) delete process.env.COOKIE_SECURE;
    else process.env.COOKIE_SECURE = originalCookieSecure;
  });

  it("keeps cookie name stable", () => {
    expect(SESSION_COOKIE).toBe("lingxi_session");
  });
});

describe("current user authorization shape", () => {
  it("keeps admin routes protected when no cookie is present", async () => {
    const permissions = await import("@/lib/permissions");
    const { GET } = await import("@/app/api/admin/gotenberg/health/route");
    vi.mocked(permissions.requireAdmin).mockResolvedValueOnce({ user: null, response: fail("UNAUTHORIZED", 401, "UNAUTHORIZED") });

    const response = await GET(new Request("http://localhost/api/admin/gotenberg/health"));

    expect(response.status).toBe(401);
  });
});
