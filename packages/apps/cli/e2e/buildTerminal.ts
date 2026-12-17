import { spawnSync } from "node:child_process";
import { join } from "node:path";

import { demoProject } from "./emulators";

/** The folder the terminal under test is built in, beside these tests. */
export const builtTerminal = join(import.meta.dirname, "dist", "Cli.js");

const asBuildSettings = Object.fromEntries(
  Object.entries({
    API_KEY: demoProject.apiKey,
    AUTH_DOMAIN: demoProject.authDomain,
    PROJECT_ID: demoProject.projectId,
    STORAGE_BUCKET: demoProject.storageBucket,
    MESSAGING_SENDER_ID: demoProject.messagingSenderId,
    APP_ID: demoProject.appId,
    EMULATORS: "true",
  }).map(([name, value]) => [`VITE_FIREBASE_${name}`, value]),
);

/**
 * Builds the terminal as it's published, but for the emulators' made-up
 * project, so the tests run what people run rather than its source. It is
 * built apart from `dist`, which keeps whatever a developer last built.
 */
export const setup = (): void => {
  const built = spawnSync(
    "npx",
    ["vite", "build", "--outDir", "e2e/dist", "--emptyOutDir", "--logLevel", "warn"],
    {
      cwd: join(import.meta.dirname, ".."),
      env: { ...process.env, ...asBuildSettings },
      stdio: "inherit",
    },
  );

  if (built.status !== 0) {
    throw new Error("Building the terminal failed.");
  }
};
