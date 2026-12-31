import { type ExtensionSignIn, extensionSignInKind } from "@punktown/core/domain";

/**
 * A fresh one-off code for a sign-in: 24 random bytes, written as hex, as the
 * desktop app makes them. Only a message carrying it signs the extension in,
 * so a page that merely knows the extension's id can't.
 */
export const newSignInCode = (): string => {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
};

/**
 * The web app's connect page, asked to sign this extension in. The page
 * signs in with Google there, where Google allows it, and messages the token
 * back to `extensionId` with `code`.
 */
export const connectPageFor = (webUrl: string, extensionId: string, code: string): string => {
  const page = new URL("/connect", webUrl);

  page.search = new URLSearchParams({
    app: "extension",
    extension: extensionId,
    state: code,
  }).toString();

  return page.toString();
};

/** What the extension expects of a sign-in it is waiting on. */
export type ExpectedSignIn = {
  /** The web app's origin, the one site whose connect page may sign the extension in. */
  readonly webOrigin: string;
  /** The code the extension opened the connect page with, or `null` if it opened none. */
  readonly code: string | null;
};

/**
 * Google's ID token in `message`, if it is the sign-in the extension asked
 * for: sent from the web app's own site, as Chrome reports the sender, and
 * carrying the code the extension is waiting on. Anything else is `null`.
 */
export const tokenFrom = (
  message: unknown,
  senderOrigin: string | undefined,
  { webOrigin, code }: ExpectedSignIn,
): string | null => {
  if (typeof message !== "object" || message === null) {
    return null;
  }

  const { kind, state, idToken } = message as Partial<ExtensionSignIn>;

  return kind === extensionSignInKind &&
    senderOrigin === webOrigin &&
    code !== null &&
    state === code &&
    typeof idToken === "string" &&
    idToken.length > 0
    ? idToken
    : null;
};
