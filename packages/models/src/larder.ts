import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/** How much of one grocery a crib can keep, which is only a bound on the stored number. */
export const mostOfOneGrocery = 999;

/**
 * What last changed how much of a grocery the crib has: an order delivered,
 * or one taken out by a critter making a meal.
 */
export const larderChangeKinds = ["delivered", "taken"] as const;

export type LarderChangeKind = (typeof larderChangeKinds)[number];

/**
 * How much of one grocery a crib has, under `cribs/{cribId}/larder/{grocery}`,
 * with the grocery's kind as the id. Each grocery has a document of its own,
 * as each piece of furniture does, so an order is paid for a grocery at a
 * time: the purse names which grocery it paid for, and the rules hold the
 * acorns it moved to that grocery's price times how many more there are.
 * Where the crib keeps it (a fridge, a freezer or a pantry) follows from the
 * grocery, so it isn't stored.
 */
export type LarderDocument = {
  readonly count: number;
  readonly change: {
    readonly kind: LarderChangeKind;
    /** Who or what changed it: the person whose order it was, or the critter that took it. */
    readonly id: string;
  };
  readonly changedBy: string;
  readonly changedAt: Timestamp;
};

export const larderSchema: DocumentSchema<LarderDocument> = {
  count: { kind: "int", min: 0, max: mostOfOneGrocery },
  change: {
    kind: "shape",
    fields: {
      kind: { kind: "oneOf", values: larderChangeKinds },
      id: { kind: "string", maxLength: limits.id },
    },
  },
  changedBy: { kind: "string", maxLength: limits.id },
  changedAt: { kind: "timestamp" },
};
