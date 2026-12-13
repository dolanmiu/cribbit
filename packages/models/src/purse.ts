import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * How acorns come and go. Finished work is what furnishes a crib, so a task
 * done earns its acorns and nothing else mints them; a new crib starts with
 * enough for a first few pieces, so there's something to buy before any agent
 * has moved in.
 */
export const acornSettings = {
  /** What a crib starts with. */
  starting: 120,
  /** What each task done earns the crib. */
  perTask: 10,
  /** The most a crib can hold, which is only a bound on the stored number. */
  most: 1_000_000,
} as const;

/** The id of the one purse each crib has. */
export const mainPurseId = "main";

/**
 * What last changed a crib's acorns: a task done, a piece bought, one put
 * away for what it cost, groceries ordered, or a basket from the pet shop.
 */
export const purseChangeKinds = [
  "earned",
  "bought",
  "sold",
  "groceries",
  "pet-supplies",
  "adopted",
] as const;

export type PurseChangeKind = (typeof purseChangeKinds)[number];

/**
 * A crib's acorns, under `cribs/{cribId}/purses/main`, kept apart from the
 * crib so earning and buying never contend with the clock. A crib that has
 * neither earned nor spent has no purse yet and holds `acornSettings.starting`;
 * its first change writes the purse, so older cribs need nothing filled in.
 *
 * Each write names what changed the count, so the rules can hold it to that
 * change: a task moving to done in the same write earns `perTask`, a piece
 * appearing costs its price, one disappearing gives its price back, more
 * of a grocery in the larder costs its price for each, more of a pet
 * supply costs its price for each, and a pet coming home costs its price.
 * Every writer moves the count by its own change alone, so two players buying at
 * once both pay, and the second is refused if the first left too little.
 */
export type PurseDocument = {
  readonly acorns: number;
  readonly change: {
    readonly kind: PurseChangeKind;
    /** The task that earned them, the piece bought or sold, the grocery ordered, or the supplies. */
    readonly id: string;
  };
  readonly changedBy: string;
  readonly changedAt: Timestamp;
};

export const purseSchema: DocumentSchema<PurseDocument> = {
  acorns: { kind: "int", min: 0, max: acornSettings.most },
  change: {
    kind: "shape",
    fields: {
      kind: { kind: "oneOf", values: purseChangeKinds },
      id: { kind: "string", maxLength: limits.id },
    },
  },
  changedBy: { kind: "string", maxLength: limits.id },
  changedAt: { kind: "timestamp" },
};
