import { type FirebaseApp, initializeApp } from "firebase/app";
import { type Auth, connectAuthEmulator, initializeAuth } from "firebase/auth";
import { connectFirestoreEmulator, type Firestore, getFirestore } from "firebase/firestore";
import { join } from "node:path";

import { fileSession } from "../account/fileSession";

/**
 * The Firebase project, the same one the web app uses. A published build has
 * it written in when it is built, since the terminal has no `.env` to read;
 * in development it comes from the environment.
 */
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

/** The Firebase services the terminal uses, made once at startup. */
export type FirebaseServices = {
  readonly app: FirebaseApp;
  readonly auth: Auth;
  readonly db: Firestore;
};

/** The file the signed-in session is kept in, inside `configDir`. */
export const sessionFile = (configDir: string): string => join(configDir, "session.json");

/**
 * Connects to Firebase, keeping the session in `configDir`, or returns `null`
 * for a build with no Firebase configuration. With
 * `VITE_FIREBASE_EMULATORS=true` it talks to the local emulators, as the web
 * app does.
 */
export const connectFirebase = (configDir: string): FirebaseServices | null => {
  const values = Object.values(firebaseConfig);

  if (values.some((value) => value === undefined || value.trim().length === 0)) {
    return null;
  }

  const app = initializeApp(firebaseConfig);
  const auth = initializeAuth(app, { persistence: fileSession(sessionFile(configDir)) });
  const db = getFirestore(app);

  if (process.env.VITE_FIREBASE_EMULATORS === "true") {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  return { app, auth, db };
};
