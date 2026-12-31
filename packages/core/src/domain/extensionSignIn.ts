/**
 * What the web app's connect page sends PunkTown's extension once someone has
 * signed in there: Google's ID token, with the one-off code the extension
 * opened the page with. An extension can't show Google's sign-in, and can't
 * listen on a port as the terminal does, so the page hands the token over as
 * a message through the browser, which tells the extension which page sent it.
 */
export type ExtensionSignIn = {
  readonly kind: typeof extensionSignInKind;
  readonly state: string;
  readonly idToken: string;
};

/** Marks the message as a sign-in, so the extension can tell it from anything else sent to it. */
export const extensionSignInKind = "punktown-sign-in";

/** The extension's answer: whether it took the token and is signed in now. */
export type ExtensionSignInReply = {
  readonly signedIn: boolean;
};
