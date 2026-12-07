import { isLive } from "@cribbit/crib";

import type { CribSnapshot } from "../cribSnapshot";

/** A critter, and where it runs, said the way the Crib page says it. */
export type RunningPlace = {
  readonly id: string;
  readonly name: string;
  readonly place: string;
};

/**
 * Where each of the crib's critters runs at `nowMs`, as seen by `uid`. Every
 * tab of theirs counts as their computer, since they cannot tell tabs apart
 * either; a critter whose runner has gone quiet is waiting for another.
 */
export function whereCrittersRun(crib: CribSnapshot, uid: string, nowMs: number): RunningPlace[] {
  return crib.critters.map(({ id, name, runner: runnerId }) => {
    const runner = crib.runners.find((each) => each.id === runnerId && isLive(each, nowMs));
    const place =
      runner === undefined
        ? "Waiting for a computer"
        : runner.kind === "server"
          ? "On Cribbit's servers"
          : runner.uid === uid
            ? "On your computer"
            : `On ${runner.displayName}'s computer`;

    return { id, name, place };
  });
}
