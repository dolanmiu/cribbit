import { isLive, type StoredRunner } from "@punktown/crib";
import type { RunnerKind } from "@punktown/models";

import type { CribSnapshot } from "../cribSnapshot";

/** A critter, and where it runs, said the way the Crib page says it. */
export type RunningPlace = {
  readonly id: string;
  readonly name: string;
  readonly place: string;
};

/** Where each kind of runner is, as a phrase that takes whose it is. */
const placeOf: Readonly<Record<Exclude<RunnerKind, "server">, (whose: string) => string>> = {
  browser: (whose) => `On ${whose} computer`,
  desktop: (whose) => `In ${whose} desktop app`,
  cli: (whose) => `In ${whose} terminal`,
};

const describeRunner = (runner: StoredRunner, uid: string): string => {
  if (runner.kind === "server") {
    return "On PunkTown's servers";
  }

  return placeOf[runner.kind](runner.uid === uid ? "your" : `${runner.displayName}'s`);
};

/**
 * Where each of the crib's critters runs at `nowMs`, as seen by `uid`. Every
 * tab of theirs counts as their computer, since they cannot tell tabs apart
 * either. A critter whose runner has gone quiet is waiting for another: one
 * that lives in a checkout can only wait for a terminal or the desktop app on
 * that checkout's computer, and one
 * in a hosted crib for PunkTown's servers, since tabs only watch a hosted crib.
 */
export const whereCrittersRun = (
  crib: CribSnapshot,
  uid: string,
  nowMs: number,
): RunningPlace[] => {
  return crib.critters.map(({ id, name, home, runner: runnerId }) => {
    const runner = crib.runners.find((each) => each.id === runnerId && isLive(each, nowMs));
    const waiting =
      home !== null
        ? "Waiting for its terminal or desktop app"
        : crib.hosting === "hosted"
          ? "Waiting for PunkTown's servers"
          : "Waiting for a computer";

    return { id, name, place: runner === undefined ? waiting : describeRunner(runner, uid) };
  });
};
