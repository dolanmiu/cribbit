import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** The view kit on a page of its own, to look at every component without a crib. */
export default defineConfig({
  root: import.meta.dirname,
  // Relative, so the built page works from any folder it's put in.
  base: "./",
  plugins: [react(), tailwindcss()],
  server: { host: "127.0.0.1", port: 5182, strictPort: true },
  build: { outDir: "dist", emptyOutDir: true },
});
