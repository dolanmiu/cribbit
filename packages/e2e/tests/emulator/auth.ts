/**
 * Google accounts in the Auth emulator. PunkTown signs in with Google alone, so
 * every account the suite makes is a Google one, made the way the emulator's
 * own sign-in popup makes one.
 */
import type { APIRequestContext } from "@playwright/test";

import { apiKey, authEmulatorHost } from "./constants";

const identityToolkit = `http://${authEmulatorHost}/identitytoolkit.googleapis.com/v1`;

/**
 * What Google says about a person in the ID token it hands the app: who they
 * are to Google (`sub`, which never changes), their address and their name.
 */
export type GoogleProfile = {
  readonly sub: string;
  readonly email: string;
  readonly name: string;
};

/**
 * Signs in to Firebase with a Google ID token, as the terminal and the desktop
 * app do with the one the connect page hands them, and resolves to the account
 * it signed in to. The first sign-in with a profile creates its account.
 *
 * The Auth emulator takes Google's side of the exchange: it accepts the token's
 * claims unsigned, whether as the JSON of the claims or as the unsigned token
 * its own sign-in popup makes.
 */
export const signInWithGoogleIdToken = async (
  request: APIRequestContext,
  googleIdToken: string,
): Promise<{ readonly uid: string; readonly email: string }> => {
  const response = await request.post(`${identityToolkit}/accounts:signInWithIdp?key=${apiKey}`, {
    data: {
      requestUri: "http://localhost",
      postBody: new URLSearchParams({
        providerId: "google.com",
        id_token: googleIdToken,
      }).toString(),
      returnSecureToken: true,
    },
  });

  if (!response.ok()) {
    throw new Error(`Signing in with Google failed: ${response.status()} ${await response.text()}`);
  }

  const { localId, email } = (await response.json()) as { localId: string; email: string };

  return { uid: localId, email };
};

/** The Google ID token the Auth emulator accepts for `profile`. */
export const googleIdTokenFor = ({ sub, email, name }: GoogleProfile): string => {
  return JSON.stringify({ sub, email, name, email_verified: true });
};
