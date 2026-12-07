import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/** How fast meadow time runs: stopped, a minute a second, or four minutes a second. */
export const clockSpeeds = ["pause", "play", "fast"] as const;

export type ClockSpeed = (typeof clockSpeeds)[number];

/**
 * The meadow's clock as everyone in the crib shares it. It is stored as the
 * minute it read when someone last changed its speed, so every player works out
 * the same time from their own clock without anything writing each tick.
 *
 * Time only passes while something is running the crib. A running computer
 * re-stamps `keptAt` every so often, and the clock stops
 * `runnerSettings.clockLapseSeconds` after the last stamp. Nobody has to be there
 * to stop it: when everyone leaves, the stamps simply end. Needs count meadow
 * minutes rather than real time, so a stopped clock stops them too.
 */
export type MeadowClock = {
  readonly minute: number;
  readonly speed: ClockSpeed;
  readonly setAt: Timestamp;
  /** When a running computer last said the clock was still running. */
  readonly keptAt: Timestamp;
};

/**
 * Where a crib's critters run. A local crib runs on the computers of the
 * people in it, shared out between whoever is there, and its time stops when
 * the last of them leaves. A hosted crib runs on Cribbit's servers, so life
 * goes on while everyone is away; that costs money, so it needs a subscription.
 */
export const hostingKinds = ["local", "hosted"] as const;

export type CribHosting = (typeof hostingKinds)[number];

/**
 * The Auth custom claim billing sets on someone whose hosting subscription is
 * active. The rules only let an owner carrying it make their crib hosted.
 */
export const hostedClaim = "hosted";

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
  /** Only the owner changes it, and only to `hosted` while their subscription is active. */
  readonly hosting: CribHosting;
  readonly clock: MeadowClock;
};

export const cribSchema: DocumentSchema<CribDocument> = {
  name: { kind: "string", maxLength: limits.name },
  ownerUid: { kind: "string", maxLength: limits.id },
  createdAt: { kind: "timestamp" },
  hosting: { kind: "oneOf", values: hostingKinds },
  clock: {
    kind: "shape",
    fields: {
      minute: { kind: "int", min: 0, max: limits.minute },
      speed: { kind: "oneOf", values: clockSpeeds },
      setAt: { kind: "timestamp" },
      keptAt: { kind: "timestamp" },
    },
  },
};
