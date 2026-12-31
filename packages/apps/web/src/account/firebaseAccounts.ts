import {
  type Auth,
  getIdTokenResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";

import { hostedClaim } from "@punktown/models";

import type { Account, Accounts } from "./account";

/** What the meadow calls someone whose Google account has no name on it. */
export const unnamed = "Meadow visitor";

const toAccount = (user: User): Account => {
  return {
    uid: user.uid,
    displayName: user.displayName?.trim() || unnamed,
    photoUrl: user.photoURL,
  };
};

/**
 * Accounts backed by Firebase Auth, signing in with Google in a popup, or,
 * given `borrowIdToken`, with the ID token Google hands over elsewhere. That's
 * for the desktop app's window, where Google won't show a popup: it borrows a
 * sign-in from the person's browser instead.
 */
export const createFirebaseAccounts = (
  auth: Auth,
  borrowIdToken?: () => Promise<string>,
): Accounts => {
  return {
    signsInThrough: borrowIdToken === undefined ? "popup" : "browser",
    watch(onChange) {
      return onAuthStateChanged(auth, (user) => onChange(user === null ? null : toAccount(user)));
    },
    async signIn() {
      if (borrowIdToken === undefined) {
        await signInWithPopup(auth, new GoogleAuthProvider());
        return;
      }

      await signInWithCredential(auth, GoogleAuthProvider.credential(await borrowIdToken()));
    },
    async signOut() {
      await signOut(auth);
    },
    async googleIdToken() {
      const provider = new GoogleAuthProvider();
      const { currentUser } = auth;
      const result =
        currentUser === null
          ? await signInWithPopup(auth, provider)
          : await reauthenticateWithPopup(currentUser, provider);
      const idToken = GoogleAuthProvider.credentialFromResult(result)?.idToken;

      if (idToken === undefined) {
        throw new Error("Google signed in without handing back an ID token.");
      }

      return idToken;
    },
    async mayHost() {
      const { currentUser } = auth;

      if (currentUser === null) {
        return false;
      }

      const { claims } = await getIdTokenResult(currentUser, true);

      return claims[hostedClaim] === true;
    },
  };
};
