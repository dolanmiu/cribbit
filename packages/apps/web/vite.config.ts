import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig, mergeConfig } from "vite";

import { viteBaseConfig } from "@punktown/tooling/vite";

export default mergeConfig(
  viteBaseConfig,
  defineConfig({
    // The desktop app extends this config from its own folder, so pin the root here.
    root: import.meta.dirname,
    plugins: [react(), tailwindcss()],
    server: {
      // Firebase only lets Google's sign-in back to the hosts it authorises, and
      // a project authorises `localhost` from the start but not `127.0.0.1`.
      // Served on 127.0.0.1, the popup opens and closes at once.
      host: "localhost",
      port: 5173,
      strictPort: true,
    },
    build: {
      outDir: "dist",
      rolldownOptions: {
        // The privacy page is a page of its own, so it can be read without the app's script.
        input: {
          app: resolve(import.meta.dirname, "index.html"),
          privacy: resolve(import.meta.dirname, "privacy.html"),
        },
      },
    },
  }),
);
