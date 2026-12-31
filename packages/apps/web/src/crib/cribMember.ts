import type { MemberRole } from "@punktown/models";

/** Someone in the crib, as everyone in it sees them. */
export type CribMember = {
  readonly uid: string;
  readonly role: MemberRole;
  readonly displayName: string;
  readonly photoUrl: string | null;
  /** When they joined, by the server's clock (estimated until the server has stamped it). */
  readonly joinedAtMs: number;
};
