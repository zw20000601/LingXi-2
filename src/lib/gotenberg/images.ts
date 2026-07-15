import { buildPdfHtml, convertHtmlToPdfWithGotenberg } from "@/lib/gotenberg/html";

export type GotenbergImageFile = {
  name: string;
  bytes: Uint8Array;
  mimeType: string;
};

function imageToPage(file: GotenbergImageFile) {
  const base64 = Buffer.from(file.bytes).toString("base64");
  return `<section style="break-after:page;page-break-after:always;display:grid;min-height:95vh;place-items:center;"><img src="data:${file.mimeType};base64,${base64}" alt="uploaded image" style="max-width:100%;max-height:95vh;width:auto;height:auto;object-fit:contain;" /></section>`;
}

export async function convertImagesToPdfWithGotenberg(files: GotenbergImageFile[]) {
  const pages = files.map(imageToPage).join("");
  const html = buildPdfHtml(
    "Images to PDF",
    `<main>${pages}</main>`,
  );
  return convertHtmlToPdfWithGotenberg(html);
}

export async function convertImageToPdfWithGotenberg(file: GotenbergImageFile) {
  return convertImagesToPdfWithGotenberg([file]);
}
