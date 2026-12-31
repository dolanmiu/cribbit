import { type FirebaseApp, getApps, initializeApp } from "firebase/app";
import { type Auth, connectAuthEmulator, getAuth } from "firebase/auth/web-extension";

/** The web app's own Firebase settings, which the build reads from its `.env` files. */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

/** Whether this build talks to the local emulators rather than the real project. */
export const usesEmulators = import.meta.env.VITE_FIREBASE_EMULATORS === "true";

/** Where the web app lives, as the build names it (see `vite.config.ts`). */
export const webUrl: string = import.meta.env.VITE_PUNKTOWN_WEB_URL;

export type ExtensionFirebase = {
  readonly app: FirebaseApp;
  readonly auth: Auth;
};

/**
 * The extension's Firebase app and its Auth, or `null` on a build with no
 * Firebase settings. Auth comes from Firebase's build for extensions, which
 * loads no code from anywhere else (Manifest V3 forbids it) and keeps the
 * session in IndexedDB, which the popup and the background share: a sign-in
 * the background takes is the popup's next time it opens. Each picks its own
 * Firestore, since the background can't hold the full one's live connection.
 */
export const startFirebase = (): ExtensionFirebase | null => {
  const values = Object.values(firebaseConfig);

  if (!values.every((value) => typeof value === "string" && value.trim().length > 0)) {
    return null;
  }

  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  const auth = getAuth(app);

  if (usesEmulators && auth.emulatorConfig === null) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  }

  return { app, auth };
};
