import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * Whether the crib's life runs: stopped, or a minute a second. There's no
 * faster setting, since nothing makes an agent work faster.
 */
export const clockSpeeds = ["pause", "play"] as const;

export type ClockSpeed = (typeof clockSpeeds)[number];

/**
 * How long the crib has lived, as everyone in it shares it: what critters'
 * needs count, and not a time of day, which the meadow's light takes from its
 * owner's own clock instead. It is stored as the minute it read when someone
 * last paused or played it, so every player works out the same minute from
 * their own clock without anything writing each tick.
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
 * the last of them leaves. A hosted crib runs on PunkTown's servers, so life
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
  /**
   * The owner's IANA time zone, which the meadow's daylight follows for every
   * player, so it's the owner's morning or night whoever looks. Only the
   * owner sets it, and their meadow keeps it up to date as they travel.
   */
  readonly timeZone: string;
  /**
   * How many minutes a task may run before its runner stops it as failed,
   * or `null` for no limit. An agent that loops, or waits on something it
   * can't show, would otherwise hold its critter all day. Only the owner
   * sets it, for the whole household.
   */
  readonly taskLimitMinutes: number | null;
  /**
   * Whether accepting work delivered as a pull request merges it too, so
   * the household's one decision lands the work. Off unless the owner
   * turns it on, since merging lands code where everyone works; cribs made
   * before it existed lack it, which reads as off.
   */
  readonly mergeOnAccept: boolean;
};

/**
 * The limits a crib's owner chooses between for a task, in minutes: half an
 * hour up to a working day.
 */
export const taskLimitChoices = [30, 60, 120, 240, 480] as const;

export const cribSchema: DocumentSchema<CribDocument> = {
  name: { kind: "string", maxLength: limits.name },
  ownerUid: { kind: "string", maxLength: limits.id },
  createdAt: { kind: "timestamp" },
  hosting: { kind: "oneOf", values: hostingKinds },
  timeZone: { kind: "string", maxLength: limits.timeZone },
  taskLimitMinutes: { kind: "int", min: 1, max: 24 * 60, nullable: true },
  mergeOnAccept: { kind: "bool" },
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
