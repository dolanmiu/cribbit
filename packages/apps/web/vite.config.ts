import { defineConfig, mergeConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteBaseConfig } from "@cribbit/tooling/vite";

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
