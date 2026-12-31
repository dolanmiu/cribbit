import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig, loadEnv, mergeConfig } from "vite";

import { viteBaseConfig } from "@punktown/tooling/vite";

/**
 * The Firebase project the published terminal app signs in to. A terminal has
 * no `.env` of its own, so the build writes in the values it is given (from
 * the environment, or the web app's `.env.local`), and a run of the built app
 * reads nothing at run time.
 */
const firebaseDefines = (mode: string): Record<string, string> => {
  const env = {
    ...loadEnv(mode, resolve(import.meta.dirname, "../web"), "VITE_FIREBASE_"),
    ...process.env,
  };

  return Object.fromEntries(
    Object.entries(env)
      .filter(([name, value]) => name.startsWith("VITE_FIREBASE_") && value !== undefined)
      .map(([name, value]) => [`process.env.${name}`, JSON.stringify(value)]),
  );
};

export default defineConfig(({ mode }) =>
  mergeConfig(viteBaseConfig, {
    plugins: [react()],
    define: firebaseDefines(mode),
    build: {
      outDir: "dist",
      ssr: resolve(import.meta.dirname, "src/Cli.tsx"),
      rolldownOptions: {
        output: {
          entryFileNames: "Cli.js",
        },
      },
    },
  }),
);
