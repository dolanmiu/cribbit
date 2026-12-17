import { defineConfig } from "vitest/config";

/**
 * The terminal's end-to-end tests, apart from the rest since they need the
 * Firebase emulators running: `npm run test:e2e` starts them, builds the
 * terminal, and runs these against both.
 */
export default defineConfig({
  root: import.meta.dirname,
  test: {
    environment: "node",
    include: ["**/*.e2e.ts"],
    globalSetup: ["./buildTerminal.ts"],
    testTimeout: 90_000,
    hookTimeout: 90_000,
    fileParallelism: false,
  },
});
