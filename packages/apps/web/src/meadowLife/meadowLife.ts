import {
  activityOf,
  mealStageAt,
  orderedNeedAt,
  passMinute,
  type PieceOfKind,
} from "@punktown/crib";
import type { ClockSpeed } from "@punktown/models";

import type { Critter, Household } from "../critters/critter";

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
 * making one and wherever it was sent, with the crib's `furniture`.
 */
const liveThroughMinute =
  (minute: number, furniture: readonly PieceOfKind[]) =>
  (critter: Critter): Critter => {
    const needs = passMinute(
      critter.needs,
      critter.status,
      critter.breaks,
      mealStageAt(critter.meal, minute),
      orderedNeedAt(critter.order, minute),
    );

    return { ...critter, needs, doing: activityOf(critter, needs, minute + 1, furniture) };
  };

/**
 * One minute later: the clock moves on and every critter lives through it,
 * with the crib's `furniture` to wash in and play at.
 */
export const passMeadowMinute = (
  life: MeadowLife,
  furniture: readonly PieceOfKind[] = [],
): MeadowLife => {
  const [first, ...rest] = life.critters;
  const live = liveThroughMinute(life.minute, furniture);

  return {
    minute: life.minute + 1,
    critters: [live(first), ...rest.map(live)],
  };
};
