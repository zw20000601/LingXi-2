import { describe, expect, it } from "vitest";
import { maskSecret } from "@/lib/security";

describe("api key masking", () => {
  it("does not expose full secrets", () => {
    expect(maskSecret("sk-live-1234567890abcd")).toBe("sk-****abcd");
    expect(maskSecret("short")).toBe("****");
    expect(maskSecret(null)).toBeNull();
  });
});
