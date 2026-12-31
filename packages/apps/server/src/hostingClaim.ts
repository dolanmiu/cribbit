import { hostedClaim } from "@punktown/models";

/** The parts of the Admin SDK's Auth that granting hosting needs. */
export type ClaimsAuth = {
  getUser(uid: string): Promise<{ readonly customClaims?: Record<string, unknown> }>;
  getUserByEmail(email: string): Promise<{ readonly uid: string }>;
  setCustomUserClaims(uid: string, claims: Record<string, unknown> | null): Promise<void>;
};

/**
 * Gives someone the `hosted` claim, or takes it away, keeping any other claim
 * they carry. Billing will do this when a subscription starts or ends; until
 * then, this is how someone is let in to try hosting. `who` is a uid, or an
 * email address to look one up by. Returns the uid it changed.
 *
 * The claim reaches the person's sign-in when it next refreshes, which the
 * web app asks for whenever it shows the choice.
 */
export const setHostingClaim = async (
  auth: ClaimsAuth,
  who: string,
  hosted: boolean,
): Promise<string> => {
  const uid = who.includes("@") ? (await auth.getUserByEmail(who)).uid : who;
  const others = Object.entries((await auth.getUser(uid)).customClaims ?? {}).filter(
    ([name]) => name !== hostedClaim,
  );
  const claims = Object.fromEntries(hosted ? [...others, [hostedClaim, true]] : others);

  await auth.setCustomUserClaims(uid, Object.keys(claims).length === 0 ? null : claims);

  return uid;
};
