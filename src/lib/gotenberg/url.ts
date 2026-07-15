import { gotenbergFetch } from "@/lib/gotenberg/client";
import { GotenbergError } from "@/lib/gotenberg/errors";

export type UrlToPdfInput = {
  url: string;
  orientation: "portrait" | "landscape";
  printBackground: boolean;
};

const maxOutputBytes = 50 * 1024 * 1024;

async function responseToLimitedPdfBytes(response: Response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/pdf")) {
    throw new GotenbergError("Conversion did not return a PDF file", "GOTENBERG_NON_PDF_OUTPUT");
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > maxOutputBytes) {
    throw new GotenbergError("Converted PDF is too large", "GOTENBERG_OUTPUT_TOO_LARGE");
  }
  return bytes;
}

export async function convertUrlToPdfWithGotenberg(input: UrlToPdfInput) {
  const landscape = input.orientation === "landscape";
  const formData = new FormData();
  formData.append("url", input.url);
  formData.append("paperWidth", landscape ? "11.69" : "8.27");
  formData.append("paperHeight", landscape ? "8.27" : "11.69");
  formData.append("marginTop", "0.39");
  formData.append("marginBottom", "0.39");
  formData.append("marginLeft", "0.39");
  formData.append("marginRight", "0.39");
  formData.append("printBackground", input.printBackground ? "true" : "false");

  const response = await gotenbergFetch("/forms/chromium/convert/url", {
    method: "POST",
    body: formData,
  });

  return responseToLimitedPdfBytes(response);
}

