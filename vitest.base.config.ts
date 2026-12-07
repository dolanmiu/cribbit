import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export const vitestBaseConfig = defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  // React Three Fiber and its test renderer ship no exports map, so Node would load
  // their CommonJS builds and a second, CommonJS copy of three. Preferring `module`
  // entries and inlining them below keeps tests on the same ESM builds as the app.
  resolve: {
    mainFields: ["module", "jsnext:main", "jsnext", "main"],
  },
  test: {
    environment: "jsdom",
    setupFiles: [fileURLToPath(new URL("./test/setup.ts", import.meta.url))],
    include: ["packages/**/*.test.{ts,tsx}"],
    // The rules are tested against the Firestore emulator, which only their own
    // `npm test` starts, so they run under their own config instead.
    exclude: ["**/node_modules/**", "packages/firestore-rules/**"],
    server: {
      deps: {
        inline: [/@react-three\//],
      },
    },
    coverage: {
      provider: "v8",
      reportsDirectory: "coverage",
      reporter: ["text", "html"],
      include: ["packages/**/src/**/*.{ts,tsx}"],
      exclude: [
        "packages/**/src/**/*.test.{ts,tsx}",
        "packages/**/src/**/*.spec.{ts,tsx}",
        "packages/firestore-rules/**",
      ],
      thresholds: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
  },
});
