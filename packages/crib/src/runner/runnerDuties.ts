import {
  type AgentQuestion,
  type PetFoodKind,
  type RunnerKind,
  runnerSettings,
  type StoredNeeds,
} from "@punktown/models";

import { minuteAt } from "../clock";
import { chooseMeal, isMealUnderWay, mealMinutes, type StoredMeal } from "../food/meal";
import type { CritterNeeds } from "../needs/needs";
import { critterNeedsAt } from "../needs/needsAt";
import { breaksOf, mayStartBreak } from "../needs/passMinute";
import { errandMinutes, isWaiting, type StoredOrder } from "../orders/order";
import { eatsBelow, petLevelsAt } from "../pets/petNeeds";
import { mealFor, toysOwned } from "../pets/pets";
import type { RunningCrib, SharedClock, StoredCritter, StoredRunner } from "../runningCrib";
import { assignCritters, byArrival } from "./assignCritters";
import { sampleAgentDuties } from "./sampleAgent";
import type { StatusChange } from "./taskQueue";

/** Who a runner is, as it writes itself into the crib. */
export type RunnerIdentity = {
  readonly id: string;
  readonly uid: string;
  readonly displayName: string;
  readonly kind: RunnerKind;
  /** The home whose critters it runs, or `null` for a browser tab. */
  readonly home: string | null;
  readonly capacity: number;
};

/**
 * One thing a runner should do for the crib. Duties are data, worked out from
 * the crib as it stands, so the logic of sharing a crib is a pure function and
 * the code that writes to Firestore stays a thin table of writes.
 */
export type RunnerDuty =
  /** Write this runner into the crib, which it has not been yet or was cleared out of. */
  | { readonly type: "join" }
  /** Say it is still here. */
  | { readonly type: "heartbeat" }
  /** Move the clock's stamp on, or start it again from where it stopped. */
  | { readonly type: "keepClock" }
  /** Take a critter that is free, or whose runner stopped beating. */
  | { readonly type: "claim"; readonly critterId: string }
  /** Hand a critter back, because the sharing-out gives it to someone else. */
  | { readonly type: "release"; readonly critterId: string }
  /** Record a held critter's needs as they stand, so nobody replays them from far back. */
  | { readonly type: "checkpoint"; readonly critterId: string; readonly needs: StoredNeeds }
  /**
   * Start a held critter that's gone to see to its hunger, or was sent to
   * cook, on a meal, taking what goes in it out of the larder, and record its
   * needs as they stand, and when the order it was sent with set off.
   */
  | {
      readonly type: "cook";
      readonly critterId: string;
      readonly meal: StoredMeal;
      readonly needs: StoredNeeds;
      readonly order: StoredOrder | null;
    }
  /**
   * Set a held critter off on what someone sent it to do, now it's free to,
   * recording when and for how long, and its needs as they stand.
   */
  | {
      readonly type: "setOff";
      readonly critterId: string;
      readonly order: StoredOrder;
      readonly needs: StoredNeeds;
    }
  /**
   * Let go of what someone sent a held critter to do, which it can't: the
   * piece has gone, or there's nothing to cook. It's set going for no time.
   */
  | { readonly type: "dropOrder"; readonly critterId: string; readonly order: StoredOrder }
  /** Clear away the record of a runner long gone. */
  | { readonly type: "forget"; readonly runnerId: string }
  /**
   * Give a hungry pet a meal of what the crib has in for it, as it goes to
   * eat on its own, unless someone fed it since `fedAt`.
   */
  | {
      readonly type: "feedPet";
      readonly petId: string;
      readonly food: PetFoodKind;
      readonly minute: number;
      readonly fedAt: number;
    }
  /** Ask, for a held critter with no agent, what the sample household asks of you. */
  | { readonly type: "ask"; readonly critterId: string; readonly question: AgentQuestion }
  /** Let a held critter with no agent stop waiting, now someone has answered it. */
  | { readonly type: "settle"; readonly change: StatusChange };

/** `runnerSettings` reads in seconds; the crib's times are in milliseconds. */
const ms = (seconds: number): number => seconds * 1000;

/** Whether a runner beat recently enough to count, judged the way the rules judge it. */
export const isLive = (runner: StoredRunner, nowMs: number): boolean => {
  return nowMs - runner.heartbeatAtMs < ms(runnerSettings.staleAfterSeconds);
};

/**
 * The first runner to arrive keeps the clock; the rest step in only once the
 * stamp is late enough that the first must have stopped beating.
 */
const clockDuties = (clock: SharedClock, rank: number, nowMs: number): RunnerDuty[] => {
  const { keepClockSeconds, keepClockFallbackSeconds } = runnerSettings;
  const dueAfter = ms(rank === 0 ? keepClockSeconds : keepClockFallbackSeconds);
  const isDue = clock.speed !== "pause" && nowMs - clock.keptAtMs >= dueAfter;

  return isDue ? [{ type: "keepClock" }] : [];
};

/**
 * Whether a critter's agent is in the middle of a task: it is working or
 * waiting on someone, or one of its tasks is under way whatever its status
 * last said. Only a critter with a home has an agent at all.
 */
const isBusy = (crib: RunningCrib, critter: StoredCritter): boolean => {
  return (
    critter.home !== null &&
    (critter.status !== "complete" ||
      crib.tasks.some(
        ({ critterId, state }) =>
          critterId === critter.id && (state === "active" || state === "blocked"),
      ))
  );
};

/**
 * What to do about what someone sent `critter` to do, if it waits on it: set
 * it off once the critter is free to go (between tasks, and not in the middle
 * of a meal), on a meal if it was sent to cook, or let it go when the piece
 * has gone or there's nothing to cook.
 */
const orderDuty = (
  crib: RunningCrib,
  critter: StoredCritter,
  needs: CritterNeeds,
  minute: number,
): RunnerDuty | null => {
  const { id: critterId, order } = critter;

  if (
    !isWaiting(order) ||
    !mayStartBreak(critter.status, breaksOf(critter)) ||
    isMealUnderWay(critter.meal, minute)
  ) {
    return null;
  }

  const dropped: RunnerDuty = {
    type: "dropOrder",
    critterId,
    order: { ...order, startedAt: minute, minutes: 0 },
  };

  if (!crib.furniture.some(({ id }) => id === order.furnitureId)) {
    return dropped;
  }

  if (order.errand === "meal") {
    const kinds = crib.furniture.map(({ kind }) => kind);
    const meal = chooseMeal(critterId, minute, crib.larder, kinds);

    return meal === null
      ? dropped
      : {
          type: "cook",
          critterId,
          meal,
          needs: { ...needs, minute },
          order: { ...order, startedAt: minute, minutes: mealMinutes(meal.dish) },
        };
  }

  return {
    type: "setOff",
    critterId,
    order: {
      ...order,
      startedAt: minute,
      minutes: errandMinutes(order.errand, needs.levels[order.errand]),
    },
    needs: { ...needs, minute },
  };
};

const critterDuties = (
  crib: RunningCrib,
  runnerId: string,
  live: readonly StoredRunner[],
  nowMs: number,
): RunnerDuty[] => {
  const assignment = assignCritters(
    crib.critters.map((critter) => ({ ...critter, busy: isBusy(crib, critter) })),
    live,
  );
  const minute = minuteAt(crib.clock, nowMs);
  const isLiveRunner = (id: string | null): boolean => live.some((runner) => runner.id === id);

  return crib.critters.flatMap((critter): RunnerDuty[] => {
    const isMine = assignment.get(critter.id) === runnerId;

    if (critter.runner !== runnerId) {
      return isMine && !isLiveRunner(critter.runner)
        ? [{ type: "claim", critterId: critter.id }]
        : [];
    }

    if (!isMine) {
      return [{ type: "release", critterId: critter.id }];
    }

    const standIn = sampleAgentDuties(crib, critter, nowMs);

    if (standIn.length > 0) {
      return standIn;
    }

    const needs = critterNeedsAt(critter, minute);
    const sent = orderDuty(crib, critter, needs, minute);

    if (sent !== null) {
      return [sent];
    }

    const meal =
      needs.tending === "hunger" && !isMealUnderWay(critter.meal, minute)
        ? chooseMeal(
            critter.id,
            minute,
            crib.larder,
            crib.furniture.map(({ kind }) => kind),
          )
        : null;

    if (meal !== null) {
      return [
        { type: "cook", critterId: critter.id, meal, needs: { ...needs, minute }, order: null },
      ];
    }

    return minute - critter.needs.minute < runnerSettings.checkpointEveryMinutes
      ? []
      : [{ type: "checkpoint", critterId: critter.id, needs: { ...needs, minute } }];
  });
};

/** A meal for each pet hungry enough to eat, of what the crib has in for it. */
const petDuties = (crib: RunningCrib, nowMs: number): RunnerDuty[] => {
  const minute = minuteAt(crib.clock, nowMs);

  return crib.pets.flatMap((pet): RunnerDuty[] => {
    const toys = toysOwned(crib.petStock, pet.species).length;
    const food = mealFor(pet, crib.petStock, minute);

    return petLevelsAt(pet, toys, minute).fed >= eatsBelow || food === null
      ? []
      : [{ type: "feedPet", petId: pet.id, food, minute, fedAt: pet.fedAt }];
  });
};

const forgetDuties = (runners: readonly StoredRunner[], nowMs: number): RunnerDuty[] => {
  return runners
    .filter((runner) => nowMs - runner.heartbeatAtMs >= ms(runnerSettings.forgetAfterSeconds))
    .map((runner) => ({ type: "forget", runnerId: runner.id }));
};

/**
 * Everything runner `runnerId` should do for a local crib at `nowMs`.
 *
 * Every runner works this out from the same crib, so they share the work
 * without talking to each other: the sharing-out says who runs which critter,
 * each runner claims and hands back only its own, and the rules refuse any
 * claim on a critter whose runner is still beating. Two runners that briefly
 * see the crib differently can leave a critter waiting a moment, but never
 * run it twice. The pets, which nobody holds, the first runner to arrive
 * feeds, as it forgets runners long gone.
 */
export const runnerDuties = (crib: RunningCrib, runnerId: string, nowMs: number): RunnerDuty[] => {
  const me = crib.runners.find((runner) => runner.id === runnerId);

  if (me === undefined) {
    return [{ type: "join" }];
  }

  const heartbeat: RunnerDuty[] =
    nowMs - me.heartbeatAtMs >= ms(runnerSettings.heartbeatSeconds) ? [{ type: "heartbeat" }] : [];

  // A runner others may already count as gone takes no part until it beats again.
  if (!isLive(me, nowMs)) {
    return heartbeat;
  }

  const live = crib.runners.filter((runner) => isLive(runner, nowMs)).sort(byArrival);
  const rank = live.indexOf(me);

  return [
    ...heartbeat,
    ...clockDuties(crib.clock, rank, nowMs),
    ...critterDuties(crib, runnerId, live, nowMs),
    ...(rank === 0 ? [...petDuties(crib, nowMs), ...forgetDuties(crib.runners, nowMs)] : []),
  ];
};

/** Names a duty, so the same one is never carried out twice at once. */
export const dutyKey = (duty: RunnerDuty): string => {
  switch (duty.type) {
    case "claim":
    case "release":
    case "checkpoint":
    case "cook":
    case "setOff":
    case "dropOrder":
    case "ask": {
      return `${duty.type}:${duty.critterId}`;
    }
    case "settle": {
      return `${duty.type}:${duty.change.critterId}`;
    }
    case "forget": {
      return `${duty.type}:${duty.runnerId}`;
    }
    case "feedPet": {
      return `${duty.type}:${duty.petId}`;
    }
    default: {
      return duty.type;
    }
  }
};
