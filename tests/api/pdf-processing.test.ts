import { beforeEach, describe, expect, it, vi } from "vitest";
import { mergePdfBuffers } from "@/lib/pdf/merge";
import { formatPageRange, getRemainingPages, parsePageRange, parsePageRangeSyntax } from "@/lib/pdf/page-range";
import { splitPdfByRange } from "@/lib/pdf/split";

const mergedBytes = new Uint8Array([37, 80, 68, 70, 45, 77, 69, 82, 71, 69]);
const splitBytes = new Uint8Array([37, 80, 68, 70, 45, 83, 80, 76, 73, 84]);

vi.mock("@/lib/gotenberg/pdf", () => ({
  mergePdfsWithGotenberg: vi.fn().mockResolvedValue(mergedBytes),
  splitPdfWithGotenberg: vi.fn().mockResolvedValue(splitBytes),
}));

describe("pdf processing with Gotenberg adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("delegates PDF merge to Gotenberg", async () => {
    const gotenberg = await import("@/lib/gotenberg/pdf");
    const result = await mergePdfBuffers([new Uint8Array([1]), new Uint8Array([2])]);

    expect(result).toEqual(mergedBytes);
    expect(gotenberg.mergePdfsWithGotenberg).toHaveBeenCalledWith([
      { name: "input-1.pdf", bytes: new Uint8Array([1]) },
      { name: "input-2.pdf", bytes: new Uint8Array([2]) },
    ]);
  });

  it("validates split range syntax before delegating to Gotenberg", async () => {
    const gotenberg = await import("@/lib/gotenberg/pdf");
    const result = await splitPdfByRange(new Uint8Array([3]), "1-2,5");

    expect(result).toEqual({ bytes: splitBytes, pageNumbers: [1, 2, 5] });
    expect(gotenberg.splitPdfWithGotenberg).toHaveBeenCalledWith({ name: "input.pdf", bytes: new Uint8Array([3]) }, "1-2,5");
  });

  it("rejects invalid page ranges without calling Gotenberg", async () => {
    const gotenberg = await import("@/lib/gotenberg/pdf");

    expect(() => parsePageRange("0", 5)).toThrow("Invalid page range format");
    expect(() => parsePageRange("1,1", 5)).toThrow("Page numbers cannot repeat");
    expect(() => parsePageRange("9", 5)).toThrow("Page number cannot exceed total pages 5");
    expect(() => parsePageRangeSyntax("5-2")).toThrow("Invalid page range format");
    await expect(splitPdfByRange(new Uint8Array([3]), "abc")).rejects.toThrow("Invalid page range format");
    expect(gotenberg.splitPdfWithGotenberg).not.toHaveBeenCalled();
  });

  it("builds a safe remaining page range and refuses deleting every page", () => {
    expect(getRemainingPages(6, [2, 4, 6])).toEqual([1, 3, 5]);
    expect(formatPageRange([1, 2, 3, 5, 7, 8])).toBe("1-3,5,7-8");
    expect(() => getRemainingPages(2, [1, 2])).toThrow("PDF_DELETE_ALL_PAGES");
  });
});
