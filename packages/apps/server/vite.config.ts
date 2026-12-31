import { resolve } from "node:path";
import { defineConfig } from "vite";

/**
 * The server as two Node scripts: `server.js`, which runs the hosted cribs,
 * and `grantHosting.js`, which hands out the `hosted` claim until billing
 * does. PunkTown's own packages are bundled in from source; Firebase stays a
 * dependency the server installs.
 */
export default defineConfig({
  build: {
    outDir: "dist",
    ssr: true,
    rolldownOptions: {
      input: {
        server: resolve(import.meta.dirname, "src/main.ts"),
        grantHosting: resolve(import.meta.dirname, "src/grantHosting.ts"),
      },
      output: {
        entryFileNames: "[name].js",
      },
    },
  },
});
