import { gotenbergFetch } from "@/lib/gotenberg/client";

export type GotenbergOfficeFile = {
  name: string;
  bytes: Uint8Array;
  mimeType?: string;
};

async function responseToBytes(response: Response) {
  return new Uint8Array(await response.arrayBuffer());
}

export async function convertOfficeToPdfWithGotenberg(file: GotenbergOfficeFile) {
  const formData = new FormData();
  formData.append(
    "files",
    new Blob([Buffer.from(file.bytes)], { type: file.mimeType || "application/octet-stream" }),
    file.name,
  );

  const response = await gotenbergFetch("/forms/libreoffice/convert", {
    method: "POST",
    body: formData,
  });

  return responseToBytes(response);
}
