import { gotenbergFetch } from "@/lib/gotenberg/client";

async function responseToBytes(response: Response) {
  return new Uint8Array(await response.arrayBuffer());
}

export function stripExternalHtmlResources(html: string) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s+(src|href|poster|action)\s*=\s*("|')\s*(?:https?:|file:|ftp:|data:text\/html|\/\/)[\s\S]*?\2/gi, "")
    .replace(/url\(\s*(['"]?)(?:https?:|file:|ftp:|\/\/)[\s\S]*?\1\s*\)/gi, "none");
}

export function buildPdfHtml(title: string, body: string) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: Arial, "Microsoft YaHei", sans-serif; margin: 40px; color: #111827; line-height: 1.7; }
    img { max-width: 100%; height: auto; }
    pre { white-space: pre-wrap; background: #f8fafc; padding: 16px; border: 1px solid #e5e7eb; border-radius: 8px; }
    table { border-collapse: collapse; width: 100%; }
    td, th { border: 1px solid #e5e7eb; padding: 8px; }
  </style>
</head>
<body>${body}</body>
</html>`;
}

export async function convertHtmlToPdfWithGotenberg(html: string) {
  const formData = new FormData();
  formData.append("files", new Blob([stripExternalHtmlResources(html)], { type: "text/html" }), "index.html");

  const response = await gotenbergFetch("/forms/chromium/convert/html", {
    method: "POST",
    body: formData,
  });

  return responseToBytes(response);
}
