import {
  type Auth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";

import type { Account, Accounts } from "./account";

/** What the meadow calls someone whose Google account has no name on it. */
export const unnamed = "Meadow visitor";

function toAccount(user: User): Account {
  return {
    uid: user.uid,
    displayName: user.displayName?.trim() || unnamed,
    photoUrl: user.photoURL,
  };
}

/** Accounts backed by Firebase Auth, signing in with Google in a popup. */
export function createFirebaseAccounts(auth: Auth): Accounts {
  return {
    watch(onChange) {
      return onAuthStateChanged(auth, (user) => onChange(user === null ? null : toAccount(user)));
    },
    async signIn() {
      await signInWithPopup(auth, new GoogleAuthProvider());
    },
    async signOut() {
      await signOut(auth);
    },
  };
}
