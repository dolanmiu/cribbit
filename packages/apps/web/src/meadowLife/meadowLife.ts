import type { ClockSpeed } from "@cribbit/models";

import type { Critter, Household } from "../critters/critter";
import { passMinute } from "../critters/needs/passMinute";

/** The clock speeds a visitor can pick, as in a life-sim's time controls. */
export type { ClockSpeed };

/** Real milliseconds per meadow minute; a paused clock schedules nothing. */
export const millisecondsPerMinute: Readonly<Record<ClockSpeed, number | null>> = {
  pause: null,
  play: 1000,
  fast: 250,
};

/** The meadow opens mid-morning on its first day, counted in minutes. */
export const openingMinute = 9 * 60 + 40;

/**
 * Everything that moves with the meadow clock: the time, and the critters whose
 * needs run down with it. Keeping both in one state means pausing the clock
 * pauses the critters too, with no second timer to drift out of step.
 */
export type MeadowLife = {
  /** Meadow minutes since midnight on day one. */
  readonly minute: number;
  readonly critters: Household;
};

/** The meadow as it stands when the visitor arrives. */
export function openMeadow(household: Household): MeadowLife {
  return { minute: openingMinute, critters: household };
}

function liveThroughMinute(critter: Critter): Critter {
  return { ...critter, needs: passMinute(critter.needs, critter.status) };
}

/** One meadow minute later: the clock moves on and every critter lives through it. */
export function passMeadowMinute(life: MeadowLife): MeadowLife {
  const [first, ...rest] = life.critters;

  return {
    minute: life.minute + 1,
    critters: [liveThroughMinute(first), ...rest.map(liveThroughMinute)],
  };
}
