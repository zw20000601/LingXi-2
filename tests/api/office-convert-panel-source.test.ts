import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(process.cwd(), "src/components/tools/office-convert-panel.tsx"), "utf8");

describe("office convert panel image picker", () => {
  it("mounts a dedicated multiple image input from first render", () => {
    expect(source).toContain('key="image-to-pdf-multiple"');
    expect(source).toContain("multiple={true}");
    expect(source).toContain('accept={imageAccept}');
    expect(source).toContain('"image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"');
  });

  it("does not rely on selected file count before enabling multiple image selection", () => {
    expect(source).not.toContain("multiple={isImageMode}");
    expect(source).not.toContain("selectedFiles.length === 0");
  });
});
