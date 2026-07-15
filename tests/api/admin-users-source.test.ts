import { readFile } from "fs/promises";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("admin user management source guard", () => {
  it("uses real user API and has no mock fallback", async () => {
    const source = await readFile(path.join(root, "src/components/admin/admin-api-pages.tsx"), "utf8");
    expect(source).toContain('"/api/admin/users"');
    expect(source).toContain("`/api/admin/users/${user.id}/${endpoint}`");
    expect(source).toContain("管理员免额度");
    expect(source).not.toContain("mockUsers");
  });

  it("keeps quota, role, and status routes server-admin-only", async () => {
    const files = ["quota", "role", "status"];
    for (const file of files) {
      const source = await readFile(path.join(root, "src/app/api/admin/users/[id]", file, "route.ts"), "utf8");
      expect(source).toContain("requireAdmin");
      expect(source).toContain("PATCH");
    }
  });
});
