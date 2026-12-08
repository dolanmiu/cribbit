import type { FirebaseOptions } from "firebase/app";

/** Where each value of the Firebase project's web config comes from, by environment variable. */
const configNames = {
  apiKey: "VITE_FIREBASE_API_KEY",
  authDomain: "VITE_FIREBASE_AUTH_DOMAIN",
  projectId: "VITE_FIREBASE_PROJECT_ID",
  storageBucket: "VITE_FIREBASE_STORAGE_BUCKET",
  messagingSenderId: "VITE_FIREBASE_MESSAGING_SENDER_ID",
  appId: "VITE_FIREBASE_APP_ID",
} as const satisfies Partial<Record<keyof FirebaseOptions, string>>;

/** Where the local emulators listen, as `host:port`. */
export type Emulators = {
  readonly auth: string;
  readonly firestore: string;
};

/** The Firebase project the server signs in to, and the local emulators if it uses them. */
export type ServerConfig = {
  readonly firebase: Required<Pick<FirebaseOptions, keyof typeof configNames>>;
  readonly emulators: Emulators | null;
};

/**
 * Reads the server's config from the environment, under the same names the
 * web app and the terminal read, so one `.env.local` serves all three in
 * development. A server missing any of it can't run a single crib, so it
 * refuses to start and names what is missing.
 *
 * With `VITE_FIREBASE_EMULATORS=true` it uses the emulators, on the ports
 * `firebase.json` gives them unless the Firebase SDKs' own variables
 * (`FIREBASE_AUTH_EMULATOR_HOST`, `FIRESTORE_EMULATOR_HOST`) say otherwise.
 */
export const serverConfigFrom = (env: NodeJS.ProcessEnv): ServerConfig => {
  const values: Record<string, string> = Object.fromEntries(
    Object.entries(configNames).map(([key, name]) => [key, env[name]?.trim() ?? ""]),
  );
  const missing = Object.entries(configNames)
    .filter(([key]) => values[key] === "")
    .map(([, name]) => name);

  if (missing.length > 0) {
    throw new Error(`Missing Firebase config: ${missing.join(", ")}.`);
  }

  return {
    firebase: values as ServerConfig["firebase"],
    emulators:
      env.VITE_FIREBASE_EMULATORS === "true"
        ? {
            auth: env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099",
            firestore: env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080",
          }
        : null,
  };
};
