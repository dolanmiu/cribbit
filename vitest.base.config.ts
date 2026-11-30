import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export const vitestBaseConfig = defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  test: {
    environment: "jsdom",
    setupFiles: [fileURLToPath(new URL("./test/setup.ts", import.meta.url))],
    include: ["packages/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reportsDirectory: "coverage",
      reporter: ["text", "html"],
      include: ["packages/**/src/**/*.{ts,tsx}"],
      exclude: ["packages/**/src/**/*.test.{ts,tsx}", "packages/**/src/**/*.spec.{ts,tsx}"],
      thresholds: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
  },
});
