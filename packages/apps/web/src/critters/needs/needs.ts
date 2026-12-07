import type { AgentStatus } from "@cribbit/core/domain";

/** What every critter has to keep topped up, as a life-sim resident does. */
export type NeedKind = "hunger" | "energy" | "fun" | "social" | "hygiene" | "comfort";

/** How full each need is, from 0 (empty) to 100 (topped up). */
export type NeedLevels = Readonly<Record<NeedKind, number>>;

/**
 * A critter's needs and the one it has gone to see to, if any. Tending is kept
 * rather than derived, so a critter finishes its snack before wandering off to
 * whichever need has become lowest in the meantime.
 */
export type CritterNeeds = {
  readonly levels: NeedLevels;
  readonly tending: NeedKind | null;
};

type NeedSpec = {
  readonly label: string;
  /** Points lost each meadow hour while the critter goes about its day. */
  readonly drainPerHour: number;
  /** Points regained each meadow hour while the critter sees to the need. */
  readonly refillPerHour: number;
  /** What the critter is up to while it tends the need, in the HUD's words. */
  readonly activity: string;
  /** How the critter feels while the need runs low and nobody has seen to it yet. */
  readonly lowMood: string;
};

/**
 * Needs described as data, so their pace can be tuned in one table. At play
 * speed a meadow hour is a real minute, so a need empties over a few minutes.
 */
export const needSpecs: Readonly<Record<NeedKind, NeedSpec>> = {
  hunger: {
    label: "Hunger",
    drainPerHour: 8,
    refillPerHour: 120,
    activity: "Having a snack",
    lowMood: "Getting peckish",
  },
  energy: {
    label: "Energy",
    drainPerHour: 5,
    refillPerHour: 30,
    activity: "Taking a nap",
    lowMood: "Getting sleepy",
  },
  fun: {
    label: "Fun",
    drainPerHour: 6,
    refillPerHour: 90,
    activity: "Chasing butterflies",
    lowMood: "Getting bored",
  },
  social: {
    label: "Social",
    drainPerHour: 4,
    refillPerHour: 90,
    activity: "Chatting with a neighbour",
    lowMood: "Getting lonely",
  },
  hygiene: {
    label: "Hygiene",
    drainPerHour: 3,
    refillPerHour: 150,
    activity: "Splashing in the pond",
    lowMood: "Feeling grubby",
  },
  comfort: {
    label: "Comfort",
    drainPerHour: 5,
    refillPerHour: 100,
    activity: "Resting somewhere cosy",
    lowMood: "Getting fidgety",
  },
};

/** The HUD lists needs in pairs, the body's needs first and then the heart's. */
export const needOrder: readonly NeedKind[] = [
  "hunger",
  "energy",
  "fun",
  "social",
  "hygiene",
  "comfort",
];

/**
 * How an agent's work wears on its critter, as multipliers on the usual drain.
 * Work is tiring, waiting on you is lonely and dull, and a critter that has
 * finished takes it easy, so needs echo status rather than ticking down blindly.
 */
export const statusDrain: Readonly<Record<AgentStatus, Partial<Record<NeedKind, number>>>> = {
  working: { energy: 1.5, hunger: 1.25 },
  blocked: { social: 2, fun: 1.5 },
  complete: { energy: 0.5, comfort: 0.5 },
};

/**
 * A need reads as low below this. It sits above the point where a critter acts,
 * so a running-low bar stays in view for a while before the critter sees to it.
 */
export const lowBelow = 30;

/** A critter goes off to see to a need once it falls below this... */
export const tendBelow = 20;

/** ...and keeps at it until it reaches this, so it is not straight back again. */
export const tendUntil = 95;

/**
 * The emptiest of the given needs (all of them by default), taking the earlier
 * one in HUD order when two are level so the answer never flickers between them.
 */
export function findLowestNeed(
  levels: NeedLevels,
  among: readonly NeedKind[] = needOrder,
): NeedKind {
  return among.reduce((low, kind) => (levels[kind] < levels[low] ? kind : low));
}
