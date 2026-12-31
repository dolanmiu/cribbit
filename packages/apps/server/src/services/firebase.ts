import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  initializeAuth,
  inMemoryPersistence,
  signInWithCustomToken,
} from "firebase/auth";
import { connectFirestoreEmulator, type Firestore, getFirestore } from "firebase/firestore";
import { deleteApp, initializeApp as initializeAdmin } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";

import { serverClaim } from "@punktown/models";

import { serverAccount } from "../serverAccount";
import type { Emulators, ServerConfig } from "./firebaseConfig";

/**
 * Points the Admin SDK at the local Auth emulator, which it reads from the
 * environment. There it signs tokens without the project's credentials.
 */
export const useAuthEmulatorForAdmin = ({ auth }: Emulators): void => {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = auth;
};

/**
 * Signs in as PunkTown's server account and returns the database as that
 * account sees it.
 *
 * The Admin SDK could write to Firestore directly, but it would skip the
 * rules, and the rules are what keep two runners from running one critter.
 * So the server only uses the Admin SDK to mint a token for its own account,
 * carrying the claim that marks it as the server, and signs in to the same
 * client SDK every other runner uses. Every write it makes is held to the
 * same rules, by the server's clock. The client SDK refreshes the session
 * itself, so one sign-in lasts for as long as the server runs.
 *
 * Minting the token takes the project's credentials: Application Default
 * Credentials wherever the server runs, or none at all against the emulators.
 */
export const connectServer = async ({ firebase, emulators }: ServerConfig): Promise<Firestore> => {
  if (emulators !== null) {
    useAuthEmulatorForAdmin(emulators);
  }

  const admin = initializeAdmin({ projectId: firebase.projectId }, "server-token");
  const token = await getAdminAuth(admin).createCustomToken(serverAccount.uid, {
    [serverClaim]: true,
  });

  await deleteApp(admin);

  const app = initializeApp(firebase);
  const auth = initializeAuth(app, { persistence: inMemoryPersistence });
  const db = getFirestore(app);

  if (emulators !== null) {
    const [host, port] = emulators.firestore.split(":");

    connectAuthEmulator(auth, `http://${emulators.auth}`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, Number(port));
  }

  await signInWithCustomToken(auth, token);

  return db;
};
