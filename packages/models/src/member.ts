import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * What someone can do in a crib. The owner made it; a player was invited in and
 * plays alongside them, building and looking after the critters, but cannot
 * rename the crib, remove anyone else or delete it.
 */
export const memberRoles = ["owner", "player"] as const;

export type MemberRole = (typeof memberRoles)[number];

/**
 * One person's place in a crib, under `cribs/{cribId}/members/{uid}`. Its id is
 * their uid, which is what lets the rules ask "is this person a member?" with a
 * single lookup. `uid` is repeated in the body because a collection-group query
 * for someone's cribs can only filter on a field.
 */
export type MemberDocument = {
  readonly uid: string;
  readonly role: MemberRole;
  readonly displayName: string;
  readonly photoUrl: string | null;
  readonly joinedAt: Timestamp;
  /** The invite they joined with, which the rules check was real; `null` for the owner. */
  readonly invite: string | null;
};

export const memberSchema: DocumentSchema<MemberDocument> = {
  uid: { kind: "string", maxLength: limits.id },
  role: { kind: "oneOf", values: memberRoles },
  displayName: { kind: "string", maxLength: limits.displayName },
  photoUrl: { kind: "string", maxLength: limits.url, nullable: true },
  joinedAt: { kind: "timestamp" },
  invite: { kind: "string", maxLength: limits.id, nullable: true },
};
