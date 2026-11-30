import { getApps, initializeApp, type FirebaseApp } from "firebase/app";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

/**
 * Keeps local previews useful without credentials while requiring an explicit,
 * complete Firebase configuration before the site connects to a backend.
 */
export function initializeFirebase(): FirebaseApp | null {
  const configuredValues = Object.values(firebaseConfig);
  const providedValues = configuredValues.filter(
    (value) => typeof value === "string" && value.trim().length > 0
  );

  if (providedValues.length === 0) {
    return null;
  }

  if (providedValues.length !== configuredValues.length) {
    throw new Error(
      "Firebase configuration is incomplete. Set every VITE_FIREBASE_* value."
    );
  }

  return getApps()[0] ?? initializeApp(firebaseConfig);
}
