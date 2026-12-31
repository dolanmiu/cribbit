/** Where Google's sign-in shows, which changes what the sign-in page says. */
export type SignInWindow = "popup" | "browser";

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
  /**
   * Where Google's sign-in shows: a popup over the page, or the person's own
   * browser, for the desktop app's window, where Google won't show it.
   */
  readonly signsInThrough: SignInWindow;
  /** Calls back with the account now and on every change; returns how to stop. */
  watch(onChange: (account: Account | null) => void): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  /**
   * Signs in with Google afresh and hands back Google's ID token, which another
   * PunkTown app on this computer (the terminal app) signs in with as the same
   * person. A browser can sign in with Google where a terminal can't, so the
   * terminal borrows it. Someone already signed in here must choose the same
   * Google account again.
   */
  googleIdToken(): Promise<string>;
  /**
   * Whether the signed-in person may have PunkTown's servers run their cribs:
   * whether their account carries the `hosted` claim. It is read from a fresh
   * token, so a subscription that has just started shows at once rather than
   * when the session next refreshes.
   */
  mayHost(): Promise<boolean>;
};
