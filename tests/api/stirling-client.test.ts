import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StirlingError, getSafeStirlingErrorMessage } from "@/lib/stirling/errors";
import { stirlingFetch } from "@/lib/stirling/client";
import { addTextWatermarkWithStirling, compressPdfWithStirling, rotatePdfWithStirling } from "@/lib/stirling/pdf";

const originalEnv = process.env;

describe("Stirling PDF client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv, STIRLING_PDF_URL: "http://127.0.0.1:3002", STIRLING_PDF_TIMEOUT_MS: "60000", STIRLING_PDF_API_KEY: "test-key" };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("uses server-only endpoints for compression, rotation, and watermarking", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockImplementation(async () => new Response(new Uint8Array([37, 80, 68, 70]), { status: 200 }));
    const file = { name: "input.pdf", bytes: new Uint8Array([1]) };

    await expect(compressPdfWithStirling(file)).resolves.toEqual(new Uint8Array([37, 80, 68, 70]));
    await expect(rotatePdfWithStirling({ file, angle: 90, pageNumbers: "1-3" })).resolves.toEqual(new Uint8Array([37, 80, 68, 70]));
    await expect(addTextWatermarkWithStirling({ file, text: "internal", opacity: 0.35, position: "CENTER" })).resolves.toEqual(new Uint8Array([37, 80, 68, 70]));

    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      "http://127.0.0.1:3002/api/v1/misc/compress-pdf",
      "http://127.0.0.1:3002/api/v1/general/rotate-pdf",
      "http://127.0.0.1:3002/api/v1/security/add-watermark",
    ]);
    const rotateForm = fetchMock.mock.calls[1][1]?.body as FormData;
    expect(rotateForm.get("angle")).toBe("90");
    expect(rotateForm.get("pageNumbers")).toBe("1-3");
    expect(rotateForm.get("fileInput")).toBeInstanceOf(Blob);
    expect(fetchMock.mock.calls[0][1]?.headers).toEqual(expect.any(Headers));
    expect((fetchMock.mock.calls[0][1]?.headers as Headers).get("X-API-KEY")).toBe("test-key");
  });

  it("maps timeout and service failures without leaking internal addresses", async () => {
    vi.spyOn(global, "fetch").mockRejectedValue(new DOMException("aborted", "AbortError"));
    await expect(stirlingFetch("/api/v1/misc/compress-pdf")).rejects.toMatchObject({ code: "STIRLING_TIMEOUT" });

    const message = getSafeStirlingErrorMessage(new StirlingError("http://127.0.0.1:3002 Docker stack", "STIRLING_UNREACHABLE"));
    expect(message).toBe("PDF 处理服务暂时不可用，请稍后重试");
    expect(message).not.toContain("127.0.0.1");
    expect(message).not.toContain("Docker");
  });

  it("refuses to call Stirling when its server-only API key is missing", async () => {
    delete process.env.STIRLING_PDF_API_KEY;
    const fetchMock = vi.spyOn(global, "fetch");

    await expect(stirlingFetch("/api/v1/info/status")).rejects.toMatchObject({ code: "STIRLING_API_KEY_MISSING" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
