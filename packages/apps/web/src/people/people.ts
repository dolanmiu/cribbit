import type { CribListing } from "@punktown/crib/firestore";

import type { Account } from "../account/account";

/**
 * An invitation into a crib, as the person it was sent to sees it before they
 * join: they can't read the crib itself until then, so its name and whose it
 * is travel with the invite.
 */
export type Invite = {
  readonly code: string;
  readonly cribId: string;
  readonly cribName: string;
  readonly createdByName: string;
  /** Past this moment the link no longer lets anyone in. */
  readonly expiresAtMs: number;
};

/**
 * Who is in which crib, behind a seam the app depends on instead of
 * Firestore: the cribs someone belongs to, the invites that let people in, and
 * leaving or being removed. `firestorePeople` implements it; tests hand in
 * `createFakePeople()`.
 */
export type People = {
  /** Every crib this person is in, the one joined first first. */
  listCribs(uid: string): Promise<readonly CribListing[]>;
  /** The invite a link carries, or `null` once it has been withdrawn or never was. */
  readInvite(code: string): Promise<Invite | null>;
  /** Joins the invite's crib as a player, which the rules allow only while it's open. */
  join(invite: Invite, account: Account): Promise<void>;
  /** Takes someone out of a crib: a player leaving, or the owner removing them. */
  removeMember(cribId: string, uid: string): Promise<void>;
  /** Opens a link into the crib, as its owner, good for about a week. */
  openInvite(
    crib: { readonly cribId: string; readonly name: string },
    owner: Account,
  ): Promise<Invite>;
  /** Closes a link early, so nobody else joins with it. */
  withdrawInvite(code: string): Promise<void>;
  /**
   * Follows the crib's invites, newest first, for its owner, who alone may
   * list them. Returns how to stop.
   */
  watchInvites(
    cribId: string,
    onChange: (invites: readonly Invite[]) => void,
    onError: (error: unknown) => void,
  ): () => void;
};
