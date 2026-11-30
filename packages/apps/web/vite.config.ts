import react from "@vitejs/plugin-react";
import { defineConfig, mergeConfig } from "vite";
import { viteBaseConfig } from "../../tooling/.vite/vite.base.config.ts";

export default mergeConfig(
  viteBaseConfig,
  defineConfig({
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
    },
    build: {
      outDir: "dist",
    },
  }),
);
