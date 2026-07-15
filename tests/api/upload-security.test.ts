import { describe, expect, it } from "vitest";
import { sanitizeFileName, uploadMaxSizeBytes, validateUploadMetadata } from "@/lib/upload-security";

describe("upload security validation", () => {
  it("accepts legal document types", () => {
    expect(validateUploadMetadata({ name: "report.pdf", size: 1024, type: "application/pdf" }).ok).toBe(true);
    expect(validateUploadMetadata({ name: "deck.pptx", size: 1024, type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" }).ok).toBe(true);
    expect(validateUploadMetadata({ name: "doc.docx", size: 1024, type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }).ok).toBe(true);
  });

  it("rejects dangerous extensions", () => {
    expect(validateUploadMetadata({ name: "evil.exe", size: 1024, type: "application/octet-stream" })).toMatchObject({ ok: false, code: "DANGEROUS_FILE_TYPE" });
    expect(validateUploadMetadata({ name: "script.js", size: 1024, type: "text/javascript" })).toMatchObject({ ok: false, code: "DANGEROUS_FILE_TYPE" });
    expect(validateUploadMetadata({ name: "run.sh", size: 1024, type: "text/x-shellscript" })).toMatchObject({ ok: false, code: "DANGEROUS_FILE_TYPE" });
  });

  it("rejects forged mime types", () => {
    expect(validateUploadMetadata({ name: "fake.pdf", size: 1024, type: "application/x-msdownload" })).toMatchObject({ ok: false, code: "MIME_TYPE_NOT_ALLOWED" });
  });

  it("rejects oversized files", () => {
    expect(validateUploadMetadata({ name: "huge.pdf", size: uploadMaxSizeBytes + 1, type: "application/pdf" })).toMatchObject({ ok: false, code: "FILE_TOO_LARGE" });
  });

  it("sanitizes dangerous filename characters", () => {
    expect(sanitizeFileName("../a b$(test).pdf")).toBe(".._a_b_test_.pdf");
  });
});
