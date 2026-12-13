import {
  type AgentQuestion,
  type RunnerKind,
  runnerSettings,
  type StoredNeeds,
} from "@cribbit/models";

import { minuteAt } from "../clock";
import { chooseMeal, isMealUnderWay, type StoredMeal } from "../food/meal";
import { needsAt } from "../needs/needsAt";
import { breaksOf } from "../needs/passMinute";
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
   * Start a held critter that's gone to see to its hunger on a meal, taking
   * what goes in it out of the larder, and record its needs as they stand.
   */
  | {
      readonly type: "cook";
      readonly critterId: string;
      readonly meal: StoredMeal;
      readonly needs: StoredNeeds;
    }
  /** Clear away the record of a runner long gone. */
  | { readonly type: "forget"; readonly runnerId: string }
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

    const needs = needsAt(critter.needs, critter.status, minute, breaksOf(critter), critter.meal);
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
      return [{ type: "cook", critterId: critter.id, meal, needs: { ...needs, minute } }];
    }

    return minute - critter.needs.minute < runnerSettings.checkpointEveryMinutes
      ? []
      : [{ type: "checkpoint", critterId: critter.id, needs: { ...needs, minute } }];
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
 * run it twice.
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
    ...(rank === 0 ? forgetDuties(crib.runners, nowMs) : []),
  ];
};

/** Names a duty, so the same one is never carried out twice at once. */
export const dutyKey = (duty: RunnerDuty): string => {
  switch (duty.type) {
    case "claim":
    case "release":
    case "checkpoint":
    case "cook":
    case "ask": {
      return `${duty.type}:${duty.critterId}`;
    }
    case "settle": {
      return `${duty.type}:${duty.change.critterId}`;
    }
    case "forget": {
      return `${duty.type}:${duty.runnerId}`;
    }
    default: {
      return duty.type;
    }
  }
};
