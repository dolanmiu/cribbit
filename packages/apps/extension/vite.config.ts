import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig, mergeConfig } from "vite";

import { viteBaseConfig } from "@cribbit/tooling/vite";

export default mergeConfig(
  viteBaseConfig,
  defineConfig({
    plugins: [react(), tailwindcss()],
    build: {
      outDir: "dist",
      rollupOptions: {
        input: {
          index: resolve(import.meta.dirname, "index.html"),
          background: resolve(import.meta.dirname, "src/background.ts"),
        },
        output: {
          entryFileNames: (chunk) =>
            chunk.name === "background" ? "src/background.js" : "assets/[name].js",
        },
      },
    },
  }),
);
