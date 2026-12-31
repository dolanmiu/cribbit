import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

import { setHostingClaim } from "./hostingClaim";
import { useAuthEmulatorForAdmin } from "./services/firebase";
import { serverConfigFrom } from "./services/firebaseConfig";

/**
 * Lets someone choose hosting for their cribs, until billing does:
 *
 *     npm run grant-hosting --workspace @punktown/server -- <uid or email> [--revoke]
 *
 * It runs with the project's credentials (Application Default Credentials),
 * or against the emulators with `VITE_FIREBASE_EMULATORS=true`.
 */
const grant = async (args: readonly string[]): Promise<void> => {
  const revoke = args.includes("--revoke");
  const [who] = args.filter((arg) => arg !== "--revoke");

  if (who === undefined) {
    throw new Error("Say whose account: a uid or an email address.");
  }

  const { firebase, emulators } = serverConfigFrom(process.env);

  if (emulators !== null) {
    useAuthEmulatorForAdmin(emulators);
  }

  const app = initializeApp({ projectId: firebase.projectId });
  const uid = await setHostingClaim(getAuth(app), who, !revoke);

  console.log(revoke ? `${uid} can no longer host towns.` : `${uid} can now host towns.`);
};

grant(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
