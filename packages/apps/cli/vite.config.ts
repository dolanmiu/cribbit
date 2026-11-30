import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig, mergeConfig } from "vite";

import { viteBaseConfig } from "@cribbit/tooling/vite";

export default mergeConfig(
  viteBaseConfig,
  defineConfig({
    plugins: [react()],
    build: {
      outDir: "dist",
      ssr: resolve(import.meta.dirname, "src/Cli.tsx"),
      rolldownOptions: {
        output: {
          entryFileNames: "Cli.js",
        },
      },
    },
  }),
);
