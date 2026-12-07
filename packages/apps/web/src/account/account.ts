/** Who is signed in, as the meadow needs to show and record them. */
export type Account = {
  readonly uid: string;
  readonly displayName: string;
  readonly photoUrl: string | null;
};

/**
 * Signing in and out, behind a seam the app depends on instead of Firebase
 * Auth itself. The app only ever watches who is signed in and asks to change
 * it, so tests hand it a stand-in and Auth stays in `firebaseAccounts`.
 */
export type Accounts = {
  /** Calls back with the account now and on every change; returns how to stop. */
  watch(onChange: (account: Account | null) => void): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
};
