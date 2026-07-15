import { gotenbergFetch } from "@/lib/gotenberg/client";

export type GotenbergPdfFile = {
  name: string;
  bytes: Uint8Array;
};

function appendPdf(formData: FormData, file: GotenbergPdfFile) {
  formData.append("files", new Blob([Buffer.from(file.bytes)], { type: "application/pdf" }), file.name);
}

async function responseToBytes(response: Response) {
  return new Uint8Array(await response.arrayBuffer());
}

export async function mergePdfsWithGotenberg(files: GotenbergPdfFile[]) {
  const formData = new FormData();
  files.forEach((file) => appendPdf(formData, file));

  const response = await gotenbergFetch("/forms/pdfengines/merge", {
    method: "POST",
    body: formData,
  });

  return responseToBytes(response);
}

export async function splitPdfWithGotenberg(file: GotenbergPdfFile, range: string) {
  const formData = new FormData();
  appendPdf(formData, file);
  formData.append("splitMode", "pages");
  formData.append("splitSpan", range.replace(/\s+/g, ""));
  formData.append("splitUnify", "true");

  const response = await gotenbergFetch("/forms/pdfengines/split", {
    method: "POST",
    body: formData,
  });

  return responseToBytes(response);
}

export async function getPdfPageCountWithGotenberg(file: GotenbergPdfFile) {
  const formData = new FormData();
  appendPdf(formData, file);
  const response = await gotenbergFetch("/forms/pdfengines/metadata/read", {
    method: "POST",
    body: formData,
  });
  const metadata = await response.json() as Record<string, Record<string, unknown>>;
  const firstFile = Object.values(metadata)[0];
  const value = firstFile?.PageCount ?? firstFile?.pageCount;
  const pageCount = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 10000) {
    throw new Error("PDF_PAGE_COUNT_UNAVAILABLE");
  }
  return pageCount;
}
