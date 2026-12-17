/**
 * People for the suite to sign in as, each one no other test shares.
 */
import type { APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { googleIdTokenFor, type GoogleProfile, signInWithGoogleIdToken } from "./auth";

/** Someone the suite signs in as. */
export type TestUser = GoogleProfile & { readonly uid: string };

/**
 * Makes a Google account in the Auth emulator, ready to choose in its sign-in
 * popup.
 *
 * Nothing in the stack acts on a new account, so one costs a single request,
 * and every test makes the people it needs rather than sharing them: no test
 * then sees a crib another made, and there is nothing to clear between tests.
 *
 * @param label - Leads the generated address, so an account is recognisable in
 *   the emulator UI and in the sign-in popup while a failing test is debugged.
 */
export const createTestUser = async (
  request: APIRequestContext,
  { label, displayName }: { readonly label: string; readonly displayName: string },
): Promise<TestUser> => {
  const id = randomUUID();
  const profile: GoogleProfile = {
    sub: `e2e-${id}`,
    email: `${label}-${id}@example.com`,
    name: displayName,
  };
  const { uid } = await signInWithGoogleIdToken(request, googleIdTokenFor(profile));

  return { ...profile, uid };
};
