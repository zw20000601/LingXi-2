import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function read(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

describe("frontend layout guardrails", () => {
  it("keeps the required public navigation and does not add PDF/help nav items", () => {
    const source = read("src/config/navigation.ts");
    expect(source).toContain('{ title: "首页", href: "/" }');
    expect(source).toContain('{ title: "工具汇总", href: "/tools" }');
    expect(source).toContain('{ title: "视频工具", href: "/tools/video" }');
    expect(source).toContain('{ title: "文档转换", href: "/tools/document" }');
    expect(source).toContain('{ title: "PPT 工具", href: "/tools/ppt" }');
    expect(source).toContain('{ title: "个人中心", href: "/dashboard" }');
    expect(source).not.toContain('{ title: "PDF 工具"');
    expect(source).not.toContain('{ title: "帮助中心"');
  });

  it("keeps the document image-to-PDF picker multiple on first render", () => {
    const source = read("src/components/tools/office-convert-panel.tsx");
    expect(source).toContain('key="image-to-pdf-multiple"');
    expect(source).toContain("multiple={true}");
    expect(source).toContain('accept={imageAccept}');
  });

  it("keeps PDF page extraction and deletion inside the existing document tool panel", () => {
    const source = read("src/components/tools/pdf-tools-panel.tsx");
    expect(source).toContain("页面提取");
    expect(source).toContain("删除页面");
    expect(source).toContain('formData.append("operation", mode)');
    expect(source).not.toContain("pdf-lib");
  });

  it("keeps URL to PDF behind the Lingxi backend API", () => {
    const source = read("src/components/tools/url-to-pdf-panel.tsx");
    expect(source).toContain('fetch("/api/pdf/from-url"');
    expect(source).not.toContain("GOTENBERG_URL");
    expect(source).not.toContain("NEXT_PUBLIC_GOTENBERG_URL");
  });

  it("keeps URL to PDF frontend errors localized by code", () => {
    const source = read("src/components/tools/url-to-pdf-panel.tsx");
    expect(source).toContain("PORT_NOT_ALLOWED");
    expect(source).toContain("仅支持默认的 HTTP 或 HTTPS 端口");
    expect(source).toContain("CONVERSION_TIMEOUT");
    expect(source).toContain("网页转换超时，请稍后重试");
    expect(source).toContain("网页转换失败，请稍后重试");
    expect(source).not.toContain("return message;");
  });

  it("keeps the header height and auth area stable", () => {
    const source = read("src/components/layout/site-header.tsx");
    expect(source).toContain("h-[72px]");
    expect(source).toContain("justify-center");
    expect(source).toContain("sm:min-w-[230px]");
  });

  it("keeps the video tool page compact with a meaningful result area", () => {
    const source = read("src/app/tools/video/page.tsx");
    expect(source).toContain("解析结果");
    expect(source).toContain("不做绕过平台限制");
    expect(source).not.toContain("min-h-[700px]");
    expect(source).not.toContain("min-h-screen");
  });

  it("keeps the main frontend pages on the shared shell layout", () => {
    for (const path of [
      "src/app/page.tsx",
      "src/app/tools/page.tsx",
      "src/app/tools/video/page.tsx",
      "src/app/tools/document/page.tsx",
      "src/app/tools/ppt/page.tsx",
    ]) {
      expect(read(path)).toContain("<PageShell");
    }
  });
});
