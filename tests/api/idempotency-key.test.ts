import { afterEach, describe, expect, it, vi } from "vitest";
import { createIdempotencyKey } from "@/lib/idempotency-key";

const originalCrypto = globalThis.crypto;

function setCrypto(value: Partial<Crypto> | undefined) {
  Object.defineProperty(globalThis, "crypto", {
    value,
    configurable: true,
  });
}

describe("createIdempotencyKey", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setCrypto(originalCrypto);
  });

  it("uses randomUUID when available", () => {
    setCrypto({
      randomUUID: () => "11111111-2222-4333-8444-555555555555",
    } as Crypto);

    expect(createIdempotencyKey("pdf")).toBe("pdf_11111111-2222-4333-8444-555555555555");
  });

  it("uses getRandomValues when randomUUID is unavailable", () => {
    setCrypto({
      getRandomValues: (array: Uint8Array) => {
        array.set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
        return array;
      },
    } as Crypto);

    const key = createIdempotencyKey("pdf");

    expect(key).toBe("pdf_00010203-0405-4607-8809-0a0b0c0d0e0f");
  });

  it("falls back to timestamp and Math.random", () => {
    setCrypto(undefined);
    vi.spyOn(Date, "now").mockReturnValue(1234567890);
    vi.spyOn(Math, "random").mockReturnValue(0.5);

    const key = createIdempotencyKey("task");

    expect(key).toMatch(/^task_1234567890_/);
    expect(key.length).toBeGreaterThan(16);
  });
});
