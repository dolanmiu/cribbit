import { type Auth, GoogleAuthProvider, signInWithCredential, type User } from "firebase/auth";

/** Who the terminal runs a crib as. */
export type TerminalAccount = {
  readonly uid: string;
  readonly displayName: string;
};

/**
 * Signing the terminal in. (Signing out only forgets the saved session.) It is
 * the seam the rest of the terminal app
 * uses, so tests hand it a fake instead of mocking Firebase Auth.
 */
export type TerminalAccounts = {
  /** Whoever the last run left signed in, once Auth has read the saved session. */
  restore(): Promise<TerminalAccount | null>;
  /** Signs in as the person whose Google ID token the web app handed over. */
  signInWithGoogle(idToken: string): Promise<TerminalAccount>;
};

/** What a runner is called when Google gave no name, as the web app calls them. */
const unnamed = "Someone";

const accountOf = (user: User): TerminalAccount => {
  return { uid: user.uid, displayName: user.displayName?.trim() || unnamed };
};

/** The terminal's accounts over Firebase Auth, with the session kept in a file. */
export const createTerminalAccounts = (auth: Auth): TerminalAccounts => {
  return {
    async restore() {
      await auth.authStateReady();

      return auth.currentUser === null ? null : accountOf(auth.currentUser);
    },
    async signInWithGoogle(idToken) {
      const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));

      return accountOf(user);
    },
  };
};
