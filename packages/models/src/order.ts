import { type NeedKind, needKinds } from "./critter";
import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * What someone can send a critter to a piece to do: see to one of its needs
 * there, such as watching the television for fun or napping in a bed, or
 * make a meal, starting at the fridge.
 */
export const errands = [...needKinds, "meal"] as const;

export type Errand = NeedKind | "meal";

/** The longest a critter keeps at what it was sent to do, in meadow minutes: a day. */
export const longestErrand = 24 * 60;

/**
 * What someone in the crib last sent a critter to do, under
 * `cribs/{cribId}/orders/{critterId}`, as a life-sim player clicks a
 * television and picks "Watch". Any member may send a critter, which writes
 * the order with `startedAt` and `minutes` left `null`. Only the critter's
 * runner changes what it is doing, so it sets the order going once the
 * critter is free: it fills in the minute it set off and how long it keeps
 * at it, and every player steps the critter on from there, as they do a
 * meal. An order the critter can't carry out, because the piece has gone or
 * there's nothing to cook, is set going for no time at all. The next order
 * writes over it.
 */
export type OrderDocument = {
  /** The piece it is sent to. */
  readonly furnitureId: string;
  readonly errand: Errand;
  readonly givenBy: string;
  readonly givenAt: Timestamp;
  /** The meadow minute it set off, or `null` until its runner sets it going. */
  readonly startedAt: number | null;
  /** How many meadow minutes it keeps at it from then (none if it couldn't), or `null` until it sets off. */
  readonly minutes: number | null;
};

export const orderSchema: DocumentSchema<OrderDocument> = {
  furnitureId: { kind: "string", maxLength: limits.id },
  errand: { kind: "oneOf", values: errands },
  givenBy: { kind: "string", maxLength: limits.id },
  givenAt: { kind: "timestamp" },
  startedAt: { kind: "int", min: 0, max: limits.minute, nullable: true },
  minutes: { kind: "int", min: 0, max: longestErrand, nullable: true },
};
