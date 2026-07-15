import { describe, expect, it } from "vitest";
import { fail, handleRouteError, ok, tooManyRequests, unauthorized } from "@/lib/response";

async function json(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

describe("api response format", () => {
  it("returns compatible success payload", async () => {
    const body = await json(ok({ value: 1 }));
    expect(body).toMatchObject({ ok: true, success: true, data: { value: 1 } });
  });

  it("returns compatible error payload", async () => {
    const body = await json(fail("bad", 400, "BAD"));
    expect(body).toMatchObject({ ok: false, success: false, code: "BAD", message: "bad", error: { code: "BAD", message: "bad" } });
  });

  it("has auth and rate limit helpers", async () => {
    expect((await json(unauthorized()))).toMatchObject({ code: "UNAUTHORIZED" });
    expect((await json(tooManyRequests()))).toMatchObject({ code: "RATE_LIMITED" });
  });

  it("does not expose internal exception details", async () => {
    const body = await json(handleRouteError(new Error("connect http://127.0.0.1:3001 at /www/wwwroot/lingxi")));
    expect(body).toMatchObject({ code: "INTERNAL_ERROR", message: "服务器暂时不可用" });
    expect(JSON.stringify(body)).not.toContain("127.0.0.1");
    expect(JSON.stringify(body)).not.toContain("/www/wwwroot");
  });
});
