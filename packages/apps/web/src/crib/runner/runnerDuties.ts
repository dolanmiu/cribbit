import { type RunnerKind, runnerTimings, type StoredNeeds } from "@cribbit/models";

import type { CribSnapshot, SharedClock, StoredRunner } from "../cribSnapshot";
import { minuteAt, needsAt } from "../householdAt";
import { assignCritters, byArrival } from "./assignCritters";

/** Who a runner is, as it writes itself into the crib. */
export type RunnerIdentity = {
  readonly id: string;
  readonly uid: string;
  readonly displayName: string;
  readonly kind: RunnerKind;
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
  /** Clear away the record of a runner long gone. */
  | { readonly type: "forget"; readonly runnerId: string };

const second = 1000;
const heartbeatMs = runnerTimings.heartbeatSeconds * second;
const staleAfterMs = runnerTimings.staleAfterSeconds * second;
/** How stale the clock's stamp may grow before the first runner moves it on, well inside its lapse. */
const keepClockMs = (runnerTimings.clockLapseSeconds * second) / 4;
/** A runner gone this long is cleared away, so the list of runners stays short. */
const forgetAfterMs = 10 * 60 * second;

/**
 * How far a held critter's stored needs may fall behind the clock, in meadow
 * minutes, before its runner records them afresh. Replaying a few hours is
 * cheap; this only keeps a long-running crib from replaying days.
 */
export const checkpointEveryMinutes = 6 * 60;

/** Whether a runner beat recently enough to count, judged the way the rules judge it. */
export function isLive(runner: StoredRunner, nowMs: number): boolean {
  return nowMs - runner.heartbeatAtMs < staleAfterMs;
}

/**
 * The first runner to arrive keeps the clock; the rest step in only once the
 * stamp is twice as late, which is when the first has stopped beating.
 */
function clockDuties(clock: SharedClock, rank: number, nowMs: number): RunnerDuty[] {
  const dueAfter = rank === 0 ? keepClockMs : keepClockMs * 2;
  const isDue = clock.speed !== "pause" && nowMs - clock.keptAtMs >= dueAfter;

  return isDue ? [{ type: "keepClock" }] : [];
}

function critterDuties(
  crib: CribSnapshot,
  runnerId: string,
  live: readonly StoredRunner[],
  nowMs: number,
): RunnerDuty[] {
  const assignment = assignCritters(crib.critters, live);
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

    if (minute - critter.needs.minute < checkpointEveryMinutes) {
      return [];
    }

    const needs = needsAt(critter.needs, critter.status, minute);

    return [{ type: "checkpoint", critterId: critter.id, needs: { ...needs, minute } }];
  });
}

function forgetDuties(runners: readonly StoredRunner[], nowMs: number): RunnerDuty[] {
  return runners
    .filter((runner) => nowMs - runner.heartbeatAtMs >= forgetAfterMs)
    .map((runner) => ({ type: "forget", runnerId: runner.id }));
}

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
export function runnerDuties(crib: CribSnapshot, runnerId: string, nowMs: number): RunnerDuty[] {
  const me = crib.runners.find((runner) => runner.id === runnerId);

  if (me === undefined) {
    return [{ type: "join" }];
  }

  const heartbeat: RunnerDuty[] =
    nowMs - me.heartbeatAtMs >= heartbeatMs ? [{ type: "heartbeat" }] : [];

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
}

/** Names a duty, so the same one is never carried out twice at once. */
export function dutyKey(duty: RunnerDuty): string {
  switch (duty.type) {
    case "claim":
    case "release":
    case "checkpoint": {
      return `${duty.type}:${duty.critterId}`;
    }
    case "forget": {
      return `${duty.type}:${duty.runnerId}`;
    }
    default: {
      return duty.type;
    }
  }
}
