import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, mergeConfig } from "vite";

import { viteBaseConfig } from "@cribbit/tooling/vite";

export default mergeConfig(
  viteBaseConfig,
  defineConfig({
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
    },
    build: {
      outDir: "dist",
    },
  }),
);
