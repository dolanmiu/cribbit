import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * A person who has signed in, under `users/{uid}`. Only they read or write it;
 * the name and photo crib-mates see are copied onto their membership instead,
 * so showing a household never means reading someone else's account.
 */
export type UserDocument = {
  readonly displayName: string;
  readonly photoUrl: string | null;
  readonly createdAt: Timestamp;
};

export const userSchema: DocumentSchema<UserDocument> = {
  displayName: { kind: "string", maxLength: limits.displayName },
  photoUrl: { kind: "string", maxLength: limits.url, nullable: true },
  createdAt: { kind: "timestamp" },
};
