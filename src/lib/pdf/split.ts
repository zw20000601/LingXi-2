import { parsePageRangeSyntax } from "@/lib/pdf/page-range";

export async function splitPdfByRange(buffer: Uint8Array, range: string) {
  const pageNumbers = parsePageRangeSyntax(range);
  const { splitPdfWithGotenberg } = await import("@/lib/gotenberg/pdf");
  const bytes = await splitPdfWithGotenberg({ name: "input.pdf", bytes: buffer }, range);
  return { bytes, pageNumbers };
}
