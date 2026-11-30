import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, mergeConfig } from "vite";
import { viteBaseConfig } from "../../tooling/.vite/vite.base.config.ts";

export default mergeConfig(
  viteBaseConfig,
  defineConfig({
    plugins: [react()],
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
