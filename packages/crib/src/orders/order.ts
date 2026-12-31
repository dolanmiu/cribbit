import { type Errand, type FurnitureKind, longestErrand, type NeedKind } from "@punktown/models";

import { furnitureSpecs, type KitchenStep } from "../furniture/catalogue";
import { type BathStage, bathStageMinutes, bathStageOf } from "../needs/bathing";
import { type CritterNeeds, needSpecs } from "../needs/needs";

/**
 * What someone last sent a critter to do, as stored: the piece, what for,
 * and, once its runner has set it going, the meadow minute it set off and how
 * many minutes it keeps at it. Everything after follows from those, as a
 * meal's stages follow from the minute it started.
 */
export type StoredOrder = {
  readonly furnitureId: string;
  readonly errand: Errand;
  readonly startedAt: number | null;
  readonly minutes: number | null;
};

/**
 * The least a critter keeps at what it was sent to do, in meadow minutes, so
 * one sent to watch the television with its fun nearly full still sits down
 * for a programme rather than getting straight back up.
 */
export const shortestErrand = 20;

const minutesPerHour = 60;

/**
 * How long a critter sent to see to `need`, which stands at `level`, keeps at
 * it: until the need is full, and never less than a short while.
 */
export const errandMinutes = (need: NeedKind, level: number): number => {
  const toFill = Math.ceil(((100 - level) / needSpecs[need].refillPerHour) * minutesPerHour);

  return Math.min(longestErrand, Math.max(shortestErrand, toFill));
};

/**
 * The need `order` keeps its critter seeing to during meadow minute
 * `minute`, or `null`: before it sets off, once it's done, and for a meal,
 * which keeps a critter busy by itself.
 */
export const orderedNeedAt = (order: StoredOrder | null, minute: number): NeedKind | null => {
  if (order === null || order.errand === "meal") {
    return null;
  }

  const { startedAt, minutes, errand } = order;

  return startedAt !== null &&
    minutes !== null &&
    minute >= startedAt &&
    minute < startedAt + minutes
    ? errand
    : null;
};

/** The piece `order` keeps its critter at during `minute`, or `null` when it isn't at one for it. */
export const orderedPieceAt = (order: StoredOrder | null, minute: number): string | null => {
  return order !== null && orderedNeedAt(order, minute) !== null ? order.furnitureId : null;
};

/** Whether `order` waits for its critter to set off. */
export const isWaiting = (order: StoredOrder | null): order is StoredOrder => {
  return order !== null && order.startedAt === null;
};

/**
 * Which step of its wash a critter is at during `minute`, or `null` when it
 * isn't washing. One sent to wash goes through every step whatever its
 * hygiene, washing until it's time to dry off and brush its teeth at the end,
 * so a critter sent to the bath has a bath; one that went by itself washes
 * until it's nearly clean (`bathStageOf`).
 */
export const bathStageAt = (
  needs: CritterNeeds,
  order: StoredOrder | null,
  minute: number,
): BathStage | null => {
  if (orderedNeedAt(order, minute) !== "hygiene" || order?.startedAt == null) {
    return bathStageOf(needs);
  }

  const left = order.startedAt + (order.minutes ?? 0) - minute;
  const { dry, teeth } = bathStageMinutes;

  return left <= teeth ? "teeth" : left <= teeth + dry ? "dry" : "wash";
};

/** Something a critter can be sent to a piece to do: what for, and the word on its button. */
export type ErrandChoice = { readonly errand: Errand; readonly verb: string };

/** The word on a piece's button, where it says more than the need's own. */
const pieceVerbs: Partial<Readonly<Record<FurnitureKind, string>>> = {
  tv: "Watch",
  "pool-table": "Play",
  "swimming-pool": "Swim",
  bed: "Nap",
  "tea-table": "Have tea",
  armchair: "Sit",
  sofa: "Sit",
  beanbag: "Flop",
  bathtub: "Bathe",
  shower: "Shower",
  fishbowl: "Watch",
  "fish-tank": "Watch",
  aquarium: "Watch",
  "moss-jar": "Look",
  terrarium: "Look",
  vivarium: "Look",
};

const needVerbs: Readonly<Record<NeedKind, string>> = {
  hunger: "Snack",
  energy: "Nap",
  fun: "Play",
  social: "Chat",
  hygiene: "Wash",
  comfort: "Rest",
};

/** The steps of a meal whose pieces a critter can be sent to cook at: where its food is cooked. */
const cooking: ReadonlySet<KitchenStep> = new Set(["hob", "oven", "microwave"]);

/**
 * What someone can send a critter to a piece of `kind` to do, as a life-sim
 * player clicks a television and picks "Watch": see to the need the piece is
 * for, wash in a shower or a bath, or prepare a meal from wherever its food
 * is kept or cooked. A piece for work, or for only another step of a meal,
 * has nothing to send a critter to it for.
 */
export const errandsAt = (kind: FurnitureKind): ErrandChoice[] => {
  const { uses, holds } = furnitureSpecs[kind];
  const needs = uses.flatMap((use): NeedKind[] => {
    if ("need" in use) {
      return [use.need];
    }

    return "bathroom" in use && (use.bathroom === "shower" || use.bathroom === "bath")
      ? ["hygiene"]
      : [];
  });

  return [
    ...needs.map((need) => ({ errand: need, verb: pieceVerbs[kind] ?? needVerbs[need] })),
    ...(holds !== undefined || uses.some((use) => "kitchen" in use && cooking.has(use.kitchen))
      ? [{ errand: "meal" as const, verb: "Prepare food" }]
      : []),
  ];
};
