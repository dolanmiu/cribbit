import { type FirebaseApp, getApps, initializeApp } from "firebase/app";
import { type Auth, connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, type Firestore, getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

/** An emulator's address, as Firebase's own `*_EMULATOR_HOST` variables write it. */
type EmulatorAddress = { readonly host: string; readonly port: number };

/**
 * Where an emulator listens: the port `npm run emulators` starts it on, unless
 * the build names another. The end-to-end stack's build does, so the stack can
 * run beside the emulators someone has open for development.
 */
const emulatorAt = (configured: string | undefined, fallback: string): EmulatorAddress => {
  const address = configured?.trim() || fallback;
  const colon = address.lastIndexOf(":");

  return { host: address.slice(0, colon), port: Number(address.slice(colon + 1)) };
};

/** The Firebase services the web app uses, made once at startup. */
export type FirebaseServices = {
  readonly app: FirebaseApp;
  readonly auth: Auth;
  readonly db: Firestore;
};

/**
 * Requires an explicit, complete Firebase configuration before the site
 * connects to a backend. A build with none returns `null`, which the app shows
 * as sign-in being unavailable. With `VITE_FIREBASE_EMULATORS=true` it talks to
 * the local emulators instead, so development needs no real project.
 */
export const initializeFirebase = (): FirebaseServices | null => {
  const configuredValues = Object.values(firebaseConfig);
  const providedValues = configuredValues.filter(
    (value) => typeof value === "string" && value.trim().length > 0,
  );

  if (providedValues.length === 0) {
    return null;
  }

  if (providedValues.length !== configuredValues.length) {
    throw new Error("Firebase configuration is incomplete. Set every VITE_FIREBASE_* value.");
  }

  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);

  if (import.meta.env.VITE_FIREBASE_EMULATORS === "true") {
    const authEmulator = emulatorAt(
      import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST,
      "127.0.0.1:9099",
    );
    const firestoreEmulator = emulatorAt(
      import.meta.env.VITE_FIRESTORE_EMULATOR_HOST,
      "127.0.0.1:8080",
    );

    connectAuthEmulator(auth, `http://${authEmulator.host}:${authEmulator.port}`, {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, firestoreEmulator.host, firestoreEmulator.port);
  }

  return { app, auth, db };
};
