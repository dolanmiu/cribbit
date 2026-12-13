import { mealStageAt, passMinute } from "@cribbit/crib";
import type { ClockSpeed, FurnitureKind } from "@cribbit/models";

import type { Critter, Household } from "../critters/critter";
import { doingNow } from "../critters/doingNow";

/** Whether the crib's life plays or is paused, which is all a visitor can choose of it. */
export type { ClockSpeed };

/** Where a new crib's clock starts counting its minutes. */
export const openingMinute = 9 * 60 + 40;

/**
 * Everything that moves with the crib's clock: its minute, and the critters
 * whose needs run down with it. Keeping both in one state means pausing the
 * clock pauses the critters too, with no second timer to drift out of step.
 */
export type MeadowLife = {
  /** Minutes the crib has lived, counted on its shared clock. */
  readonly minute: number;
  readonly critters: Household;
};

/** The meadow as it stands when the visitor arrives. */
export const openMeadow = (household: Household): MeadowLife => {
  return { minute: openingMinute, critters: household };
};

/**
 * `critter` once it has lived through `minute`, through its meal if it's
 * making one, washing with what the crib has, `kinds`.
 */
const liveThroughMinute =
  (minute: number, kinds: readonly FurnitureKind[]) =>
  (critter: Critter): Critter => {
    const needs = passMinute(
      critter.needs,
      critter.status,
      critter.breaks,
      mealStageAt(critter.meal, minute),
    );

    return {
      ...critter,
      needs,
      doing: doingNow(critter.id, critter.meal, needs, minute + 1, kinds),
    };
  };

/**
 * One minute later: the clock moves on and every critter lives through it,
 * with the crib's furniture, `kinds`, to wash with.
 */
export const passMeadowMinute = (
  life: MeadowLife,
  kinds: readonly FurnitureKind[] = [],
): MeadowLife => {
  const [first, ...rest] = life.critters;
  const live = liveThroughMinute(life.minute, kinds);

  return {
    minute: life.minute + 1,
    critters: [live(first), ...rest.map(live)],
  };
};
