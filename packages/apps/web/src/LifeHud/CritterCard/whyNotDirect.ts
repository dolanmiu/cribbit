import { isLive, mayDirect } from "@punktown/crib";

import type { InhabitedCrib } from "../../crib/cribSnapshot";
import type { Critter } from "../../critters/critter";

/**
 * Why `uid` can't say who a critter is or when it works, or `null` when they
 * can: both direct an agent on somebody's own computer, so both are theirs.
 * `toDo` is what they'd be starting the critter for, when nothing was written yet.
 */
export const whyNotDirect = (
  { id, name }: Critter,
  crib: InhabitedCrib,
  written: { readonly writtenBy: string } | null,
  uid: string,
  toDo: string,
): string | null => {
  const nowMs = Date.now();

  if (mayDirect(crib, id, written, uid, nowMs)) {
    return null;
  }

  const held = crib.critters.find((each) => each.id === id)?.runner;
  const runner = crib.runners.find((each) => each.id === held && isLive(each, nowMs));

  if (runner !== undefined) {
    return `${name} runs on ${runner.displayName}'s computer, so only they can change this.`;
  }

  return written === null
    ? `${name} isn't running. Start its terminal or the desktop app to ${toDo}.`
    : `${name} isn't running, so only whoever wrote this can change it.`;
};
