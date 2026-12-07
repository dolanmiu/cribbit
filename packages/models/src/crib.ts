import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/** How fast meadow time runs: stopped, a minute a second, or four minutes a second. */
export const clockSpeeds = ["pause", "play", "fast"] as const;

export type ClockSpeed = (typeof clockSpeeds)[number];

/**
 * The meadow's clock as everyone in the crib shares it. It is stored as the
 * minute it read when someone last changed its speed, so every player works out
 * the same time from their own clock without anything writing each tick.
 */
export type MeadowClock = {
  readonly minute: number;
  readonly speed: ClockSpeed;
  readonly setAt: Timestamp;
};

/**
 * A household and its lot, under `cribs/{cribId}`. Who may visit lives in its
 * `members` subcollection rather than here, so joining or leaving never
 * contends with the clock, and what has been built, who lives there and what
 * they are doing each live in subcollections of their own.
 */
export type CribDocument = {
  readonly name: string;
  /** Who made the crib. Only they may rename it, remove players or delete it. */
  readonly ownerUid: string;
  readonly createdAt: Timestamp;
  readonly clock: MeadowClock;
};

export const cribSchema: DocumentSchema<CribDocument> = {
  name: { kind: "string", maxLength: limits.name },
  ownerUid: { kind: "string", maxLength: limits.id },
  createdAt: { kind: "timestamp" },
  clock: {
    kind: "shape",
    fields: {
      minute: { kind: "int", min: 0, max: limits.minute },
      speed: { kind: "oneOf", values: clockSpeeds },
      setAt: { kind: "timestamp" },
    },
  },
};
