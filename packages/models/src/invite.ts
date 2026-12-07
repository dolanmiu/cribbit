import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * An open invitation into a crib, under `invites/{code}`. The code is its
 * unguessable id, so the link can be short and anyone signed in who has it can
 * read who is asking them in before they join. Names are copied in because the
 * person invited cannot read the crib or its members until they have joined.
 */
export type InviteDocument = {
  readonly cribId: string;
  readonly cribName: string;
  readonly createdBy: string;
  readonly createdByName: string;
  readonly createdAt: Timestamp;
  /** Past this moment the code no longer lets anyone in. */
  readonly expiresAt: Timestamp;
};

export const inviteSchema: DocumentSchema<InviteDocument> = {
  cribId: { kind: "string", maxLength: limits.id },
  cribName: { kind: "string", maxLength: limits.name },
  createdBy: { kind: "string", maxLength: limits.id },
  createdByName: { kind: "string", maxLength: limits.displayName },
  createdAt: { kind: "timestamp" },
  expiresAt: { kind: "timestamp" },
};
