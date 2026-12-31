import type { StoredHire } from "@punktown/crib";

/** `hires` without whatever there is between the two, as it's written over or ended. */
export const withoutHire = (
  hires: readonly StoredHire[],
  manager: string,
  hired: string,
): readonly StoredHire[] =>
  hires.filter((hire) => hire.manager !== manager || hire.hired !== hired);

/** `hired` working for `manager`, both having agreed, unless `more` says otherwise. */
export const sampleHire = (
  manager: string,
  hired: string,
  more: Partial<StoredHire> = {},
): StoredHire => ({
  offerId: `${manager}-${hired}`,
  manager,
  hired,
  job: "Look after the post.",
  managerAnswer: { agrees: true, why: "It'd help." },
  hiredAnswer: { agrees: true, why: "Happy to." },
  offeredAtMs: 1,
  ...more,
});

/** `hires` with a job just offered, which neither side has said anything to yet. */
export const withOffer = (
  hires: readonly StoredHire[],
  manager: string,
  hired: string,
  job: string,
): readonly StoredHire[] => [
  ...withoutHire(hires, manager, hired),
  sampleHire(manager, hired, {
    job,
    managerAnswer: null,
    hiredAnswer: null,
    offeredAtMs: Date.now(),
  }),
];
