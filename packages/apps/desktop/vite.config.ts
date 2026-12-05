import { resolve } from "node:path";
import { defineConfig, mergeConfig } from "vite";

import webViteConfig from "@cribbit/web/vite";

/**
 * Serves and builds the web frontend for the Tauri shell, on a port of its own.
 *
 * Sharing the web app's dev server meant `tauri dev` failed whenever that
 * server was already running. Its own port and cache let both run side by side.
 */
export default mergeConfig(
  webViteConfig,
  defineConfig({
    cacheDir: resolve(import.meta.dirname, "node_modules/.vite"),
    server: {
      host: "127.0.0.1",
      port: 1420,
    },
    build: {
      outDir: resolve(import.meta.dirname, "dist"),
      emptyOutDir: true,
    },
  }),
);
