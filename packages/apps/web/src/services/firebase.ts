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
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  return { app, auth, db };
};
