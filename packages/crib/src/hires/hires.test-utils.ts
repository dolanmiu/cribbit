import type { StoredHire } from "./hires";

const yes = { agrees: true, why: "Happy to." };

/** `hired` working for `manager`, both having agreed, unless `more` says otherwise. */
export const sampleHire = (
  manager: string,
  hired: string,
  more: Partial<StoredHire> = {},
): StoredHire => ({
  offerId: `${manager}-${hired}`,
  manager,
  hired,
  job: `Help ${manager}.`,
  managerAnswer: yes,
  hiredAnswer: yes,
  offeredAtMs: 1,
  ...more,
});
