import { resolve } from "node:path";
import { defineConfig, mergeConfig } from "vite";

import webViteConfig from "@cribbit/web/vite";

/** Where the web app lives, unless `VITE_CRIBBIT_WEB_URL` names another (as the terminal's `CRIBBIT_WEB_URL` does). */
const publicWebUrl = process.env.VITE_CRIBBIT_WEB_URL ?? "https://cribbit-app.web.app";

/**
 * Serves and builds the web frontend for the Tauri shell, on a port of its own.
 *
 * Sharing the web app's dev server meant `tauri dev` failed whenever that
 * server was already running. Its own port and cache let both run side by side.
 *
 * A built window's address (`tauri://localhost`) is one only the app can open,
 * so the build names the web app's, for invite links and for signing in
 * through the browser. In development the window is on this dev server, which
 * a browser can open too, so it uses its own.
 */
export default defineConfig(({ command }) =>
  mergeConfig(webViteConfig, {
    cacheDir: resolve(import.meta.dirname, "node_modules/.vite"),
    server: {
      host: "127.0.0.1",
      port: 1420,
    },
    build: {
      outDir: resolve(import.meta.dirname, "dist"),
      emptyOutDir: true,
    },
    define:
      command === "build"
        ? { "import.meta.env.VITE_CRIBBIT_WEB_URL": JSON.stringify(publicWebUrl) }
        : {},
  }),
);
