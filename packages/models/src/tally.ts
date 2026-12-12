import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * What a crib keeps count of, for the treasures it turns up: tasks done, and
 * finished work someone looked over. Each is something a write in the crib
 * shows happening, so the rules can hold a count to it, as they hold the
 * purse to what earns and spends acorns. Counting care as well as work keeps
 * looking work over worth as much as getting more of it done.
 */
export const tallyKinds = ["done", "lookedOver"] as const;

export type TallyKind = (typeof tallyKinds)[number];

/** The id of the one tallies document each crib has. */
export const mainTalliesId = "main";

/** The most a tally holds, which is only a bound on the stored number. */
const mostCounted = 1_000_000;

/**
 * A crib's tallies, under `cribs/{cribId}/tallies/main`. A crib that has
 * counted nothing has no tallies yet and stands at none of each; its first
 * count writes them.
 *
 * Each write names what it counted, so the rules can hold the count to it: a
 * task moving to done in the same write counts one `done`, and a review
 * appearing on a task counts one `lookedOver`. Every writer moves its own
 * tally alone, by one, so two counted at once both count.
 */
export type TalliesDocument = {
  readonly done: number;
  readonly lookedOver: number;
  readonly change: {
    readonly kind: TallyKind;
    /** The task done, or looked over. */
    readonly id: string;
  };
  readonly changedBy: string;
  readonly changedAt: Timestamp;
};

export const talliesSchema: DocumentSchema<TalliesDocument> = {
  done: { kind: "int", min: 0, max: mostCounted },
  lookedOver: { kind: "int", min: 0, max: mostCounted },
  change: {
    kind: "shape",
    fields: {
      kind: { kind: "oneOf", values: tallyKinds },
      id: { kind: "string", maxLength: limits.id },
    },
  },
  changedBy: { kind: "string", maxLength: limits.id },
  changedAt: { kind: "timestamp" },
};
