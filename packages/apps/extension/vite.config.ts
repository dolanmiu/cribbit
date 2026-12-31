import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig, loadEnv, mergeConfig, type Plugin } from "vite";

import { viteBaseConfig } from "@punktown/tooling/vite";

import { manifestFor } from "./src/manifest";

/**
 * The web app's folder. Its `.env` files hold the Firebase settings every
 * browser surface shares, so the extension reads them from there rather than
 * keeping a copy that could drift.
 */
const webDir = resolve(import.meta.dirname, "../web");

/** Where the web app lives when nothing names another, as for the terminal and the desktop app. */
const publicWebUrl = "https://cribbit-app.web.app";

/** Writes `manifest.json` into the build, naming the web app the build signs in through. */
const writeManifest = (webUrl: string): Plugin => ({
  name: "punktown-extension-manifest",
  generateBundle() {
    this.emitFile({
      type: "asset",
      fileName: "manifest.json",
      source: `${JSON.stringify(manifestFor(webUrl), null, 2)}\n`,
    });
  },
});

/**
 * Builds the popup and the background service worker. The web app's address
 * is fixed at build time, in the code and in the manifest alike, because the
 * extension signs in through that site's connect page and takes messages from
 * nowhere else. `VITE_PUNKTOWN_WEB_URL` points a development build at a local
 * web app.
 */
export default defineConfig(({ mode }) => {
  const webUrl = loadEnv(mode, webDir, "VITE_").VITE_PUNKTOWN_WEB_URL?.trim() || publicWebUrl;

  return mergeConfig(
    viteBaseConfig,
    defineConfig({
      envDir: webDir,
      plugins: [react(), tailwindcss(), writeManifest(webUrl)],
      define: { "import.meta.env.VITE_PUNKTOWN_WEB_URL": JSON.stringify(webUrl) },
      build: {
        outDir: "dist",
        rollupOptions: {
          input: {
            index: resolve(import.meta.dirname, "index.html"),
            background: resolve(import.meta.dirname, "src/background/background.ts"),
          },
          output: {
            entryFileNames: (chunk) =>
              chunk.name === "background" ? "background.js" : "assets/[name].js",
          },
        },
      },
    }),
  );
});
