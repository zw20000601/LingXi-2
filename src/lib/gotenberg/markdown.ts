import { buildPdfHtml, convertHtmlToPdfWithGotenberg } from "@/lib/gotenberg/html";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function markdownToSafeHtml(markdown: string) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let inList = false;
  let inCode = false;
  const code: string[] = [];

  function closeList() {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  }

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      if (inCode) {
        html.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
        code.length = 0;
        inCode = false;
      } else {
        closeList();
        inCode = true;
      }
      continue;
    }

    if (inCode) {
      code.push(line);
      continue;
    }

    const text = escapeHtml(line.trim());
    if (!text) {
      closeList();
      continue;
    }

    if (text.startsWith("### ")) {
      closeList();
      html.push(`<h3>${text.slice(4)}</h3>`);
    } else if (text.startsWith("## ")) {
      closeList();
      html.push(`<h2>${text.slice(3)}</h2>`);
    } else if (text.startsWith("# ")) {
      closeList();
      html.push(`<h1>${text.slice(2)}</h1>`);
    } else if (text.startsWith("- ") || text.startsWith("* ")) {
      if (!inList) {
        html.push("<ul>");
        inList = true;
      }
      html.push(`<li>${text.slice(2)}</li>`);
    } else {
      closeList();
      html.push(`<p>${text}</p>`);
    }
  }

  closeList();
  if (inCode) html.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
  return html.join("\n");
}

export async function convertMarkdownToPdfWithGotenberg(markdown: string, title = "Markdown") {
  return convertHtmlToPdfWithGotenberg(buildPdfHtml(title, markdownToSafeHtml(markdown)));
}
