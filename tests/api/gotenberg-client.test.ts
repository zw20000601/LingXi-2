import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkGotenbergHealth, gotenbergFetch } from "@/lib/gotenberg/client";
import { GotenbergError } from "@/lib/gotenberg/errors";
import { getPdfPageCountWithGotenberg, mergePdfsWithGotenberg, splitPdfWithGotenberg } from "@/lib/gotenberg/pdf";
import { convertOfficeToPdfWithGotenberg } from "@/lib/gotenberg/office";
import { convertHtmlToPdfWithGotenberg, stripExternalHtmlResources } from "@/lib/gotenberg/html";
import { convertMarkdownToPdfWithGotenberg, markdownToSafeHtml } from "@/lib/gotenberg/markdown";
import { convertImageToPdfWithGotenberg, convertImagesToPdfWithGotenberg } from "@/lib/gotenberg/images";
import { convertUrlToPdfWithGotenberg } from "@/lib/gotenberg/url";

const originalEnv = process.env;

describe("Gotenberg client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = {
      ...originalEnv,
      GOTENBERG_URL: "http://127.0.0.1:3001",
      GOTENBERG_ENABLED: "true",
      GOTENBERG_TIMEOUT_MS: "60000",
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("returns clear configuration errors without exposing URLs", async () => {
    delete process.env.GOTENBERG_URL;

    await expect(gotenbergFetch("/health")).rejects.toMatchObject({
      code: "GOTENBERG_URL_MISSING",
      message: "Gotenberg service URL is not configured",
    });
  });

  it("returns clear disabled errors", async () => {
    process.env.GOTENBERG_ENABLED = "false";

    await expect(gotenbergFetch("/health")).rejects.toMatchObject({
      code: "GOTENBERG_DISABLED",
      message: "Gotenberg service is disabled",
    });
  });

  it("maps non-2xx responses to safe business errors", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue(new Response("http://internal:3000/stack", { status: 500 }));

    await expect(gotenbergFetch("/forms/pdfengines/merge")).rejects.toMatchObject({
      code: "GOTENBERG_REQUEST_FAILED",
      message: "Gotenberg PDF service returned an error",
    });
  });

  it("uses merge and split endpoints with safe FormData", async () => {
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), { status: 200 }))
      .mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), { status: 200 }));

    await expect(mergePdfsWithGotenberg([{ name: "=a.pdf", bytes: new Uint8Array([1]) }])).resolves.toEqual(new Uint8Array([1, 2, 3]));
    await expect(splitPdfWithGotenberg({ name: "b.pdf", bytes: new Uint8Array([2]) }, "1-2,5")).resolves.toEqual(new Uint8Array([1, 2, 3]));

    expect(fetchMock.mock.calls[0][0]).toBe("http://127.0.0.1:3001/forms/pdfengines/merge");
    expect(fetchMock.mock.calls[1][0]).toBe("http://127.0.0.1:3001/forms/pdfengines/split");
  });

  it("reads PDF page count through the PDF metadata endpoint", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify({ "input.pdf": { PageCount: 6 } }), { status: 200 }));
    await expect(getPdfPageCountWithGotenberg({ name: "input.pdf", bytes: new Uint8Array([1]) })).resolves.toBe(6);
    expect(fetchMock.mock.calls[0][0]).toBe("http://127.0.0.1:3001/forms/pdfengines/metadata/read");
  });

  it("uses LibreOffice conversion endpoint for Office files", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue(new Response(new Uint8Array([4, 5, 6]), { status: 200 }));

    await expect(convertOfficeToPdfWithGotenberg({ name: "report.docx", bytes: new Uint8Array([1]), mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).resolves.toEqual(new Uint8Array([4, 5, 6]));

    expect(fetchMock.mock.calls[0][0]).toBe("http://127.0.0.1:3001/forms/libreoffice/convert");
  });

  it("uses Chromium HTML endpoint for HTML, Markdown, and images", async () => {
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockImplementation(async () => new Response(new Uint8Array([7, 8, 9]), { status: 200 }));

    await expect(convertHtmlToPdfWithGotenberg("<h1>Hello</h1>")).resolves.toEqual(new Uint8Array([7, 8, 9]));
    await expect(convertMarkdownToPdfWithGotenberg("# Hello")).resolves.toEqual(new Uint8Array([7, 8, 9]));
    await expect(convertImageToPdfWithGotenberg({ name: "a.png", bytes: new Uint8Array([1]), mimeType: "image/png" })).resolves.toEqual(new Uint8Array([7, 8, 9]));
    await expect(convertImagesToPdfWithGotenberg([
      { name: "a.png", bytes: new Uint8Array([1]), mimeType: "image/png" },
      { name: "b.jpg", bytes: new Uint8Array([2]), mimeType: "image/jpeg" },
    ])).resolves.toEqual(new Uint8Array([7, 8, 9]));

    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      "http://127.0.0.1:3001/forms/chromium/convert/html",
      "http://127.0.0.1:3001/forms/chromium/convert/html",
      "http://127.0.0.1:3001/forms/chromium/convert/html",
      "http://127.0.0.1:3001/forms/chromium/convert/html",
    ]);
  });

  it("uses Chromium URL endpoint with server-side fixed PDF options", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue(new Response(new Uint8Array([10, 11]), {
      status: 200,
      headers: { "content-type": "application/pdf" },
    }));

    await expect(convertUrlToPdfWithGotenberg({ url: "https://example.com/", orientation: "landscape", printBackground: true })).resolves.toEqual(new Uint8Array([10, 11]));

    expect(fetchMock.mock.calls[0][0]).toBe("http://127.0.0.1:3001/forms/chromium/convert/url");
    const body = fetchMock.mock.calls[0][1]?.body as FormData;
    expect(body.get("url")).toBe("https://example.com/");
    expect(body.get("paperWidth")).toBe("11.69");
    expect(body.get("printBackground")).toBe("true");
    expect(body.get("extraHttpHeaders")).toBeNull();
    expect(body.get("webhookURL")).toBeNull();
  });

  it("rejects non-PDF URL conversion output", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue(new Response("html", {
      status: 200,
      headers: { "content-type": "text/html" },
    }));

    await expect(convertUrlToPdfWithGotenberg({ url: "https://example.com/", orientation: "portrait", printBackground: false })).rejects.toMatchObject({
      code: "GOTENBERG_NON_PDF_OUTPUT",
    });
  });

  it("sanitizes HTML and Markdown before Chromium conversion", () => {
    const html = stripExternalHtmlResources('<script>alert(1)</script><img src="http://127.0.0.1/a.png"><a href="file:///etc/passwd">x</a><div onclick="x()">ok</div>');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("127.0.0.1");
    expect(html).not.toContain("file://");
    expect(html).not.toContain("onclick");

    const markdown = markdownToSafeHtml("# Safe\n<script>alert(1)</script>");
    expect(markdown).toContain("&lt;script&gt;");
    expect(markdown).not.toContain("<script>");
  });

  it("reports health without returning service URL", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue(new Response("ok", { status: 200 }));

    const health = await checkGotenbergHealth();
    const text = JSON.stringify(health);

    expect(health.reachable).toBe(true);
    expect(text).not.toContain("127.0.0.1");
  });

  it("uses safe timeout error", async () => {
    vi.spyOn(global, "fetch").mockRejectedValue(new DOMException("aborted", "AbortError"));

    await expect(gotenbergFetch("/health")).rejects.toBeInstanceOf(GotenbergError);
    await expect(gotenbergFetch("/health")).rejects.toMatchObject({ code: "GOTENBERG_TIMEOUT" });
  });
});
