import { stirlingFetch } from "@/lib/stirling/client";

export type StirlingPdfFile = {
  name: string;
  bytes: Uint8Array;
};

export type WatermarkPosition = "TOP_LEFT" | "TOP_CENTER" | "TOP_RIGHT" | "CENTER" | "BOTTOM_LEFT" | "BOTTOM_CENTER" | "BOTTOM_RIGHT";

function appendPdf(formData: FormData, file: StirlingPdfFile) {
  formData.append("fileInput", new Blob([Buffer.from(file.bytes)], { type: "application/pdf" }), file.name);
}

async function responseToBytes(response: Response) {
  return new Uint8Array(await response.arrayBuffer());
}

export async function compressPdfWithStirling(file: StirlingPdfFile) {
  const formData = new FormData();
  appendPdf(formData, file);
  formData.append("optimizeLevel", "2");
  const response = await stirlingFetch("/api/v1/misc/compress-pdf", { method: "POST", body: formData });
  return responseToBytes(response);
}

export async function rotatePdfWithStirling(input: { file: StirlingPdfFile; angle: 90 | 180 | 270; pageNumbers?: string }) {
  const formData = new FormData();
  appendPdf(formData, input.file);
  formData.append("angle", String(input.angle));
  formData.append("rotateAll", input.pageNumbers ? "false" : "true");
  if (input.pageNumbers) formData.append("pageNumbers", input.pageNumbers);
  const response = await stirlingFetch("/api/v1/general/rotate-pdf", { method: "POST", body: formData });
  return responseToBytes(response);
}

export async function addTextWatermarkWithStirling(input: {
  file: StirlingPdfFile;
  text: string;
  opacity: number;
  position: WatermarkPosition;
}) {
  const formData = new FormData();
  appendPdf(formData, input.file);
  formData.append("watermarkType", "text");
  formData.append("watermarkText", input.text);
  formData.append("opacity", String(input.opacity));
  formData.append("position", input.position);
  formData.append("rotation", "45");
  formData.append("fontSize", "36");
  const response = await stirlingFetch("/api/v1/security/add-watermark", { method: "POST", body: formData });
  return responseToBytes(response);
}
