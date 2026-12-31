import type { ExtensionSignInReply } from "@punktown/core/domain";

import { tokenFrom } from "../signIn/signInRequest";

/** What taking a sign-in needs from the browser and from Firebase. */
export type SignInTaker = {
  /** The web app's origin, the one site whose connect page may sign the extension in. */
  readonly webOrigin: string;
  heldCode(): Promise<string | null>;
  forgetCode(): Promise<void>;
  signIn(idToken: string): Promise<void>;
};

/**
 * Answers the connect page's message: signs in with its token if it is the
 * sign-in the extension asked for, and says whether it did, so the page can
 * tell the person. The code is spent once it has signed in, so the same
 * message can't sign in again.
 */
export const takeSignIn = async (
  message: unknown,
  senderOrigin: string | undefined,
  { webOrigin, heldCode, forgetCode, signIn }: SignInTaker,
): Promise<ExtensionSignInReply> => {
  const idToken = tokenFrom(message, senderOrigin, { webOrigin, code: await heldCode() });

  if (idToken === null) {
    return { signedIn: false };
  }

  try {
    await signIn(idToken);
    await forgetCode();

    return { signedIn: true };
  } catch {
    return { signedIn: false };
  }
};
