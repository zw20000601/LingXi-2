import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globals: true,
    pool: "forks",
    fileParallelism: false,
    setupFiles: ["tests/helpers/vitest-setup.ts"],
    testTimeout: 30000,
  },
  resolve: {
    alias: {
      "@": new URL("./src", import.meta.url).pathname,
    },
  },
});
