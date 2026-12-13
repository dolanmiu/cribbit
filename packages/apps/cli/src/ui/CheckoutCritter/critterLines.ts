import {
  bathActivity,
  breaksOf,
  isLive,
  mealActivity,
  minuteAt,
  needOrder,
  needsAt,
  needSpecs,
  type RunningCrib,
} from "@cribbit/crib";
import type { AgentStatus } from "@cribbit/models";

import type { Checkout } from "../../home/checkout";

/** What the checkout's critter is up to, as words. */
const statusWords: Readonly<Record<AgentStatus, string>> = {
  working: "Working",
  blocked: "Waiting on you",
  complete: "Resting",
};

/** How wide a need's bar is drawn, in characters. */
const barWidth = 10;

/** One need as the terminal draws it: a label, a bar and its level. */
export type NeedLine = { readonly label: string; readonly bar: string; readonly level: number };

/** The checkout's critter at `nowMs`, ready to print, or `null` before it has moved in. */
export type CritterLines = {
  readonly name: string;
  readonly species: string;
  readonly place: string;
  readonly status: string;
  readonly needs: readonly NeedLine[];
};

const bar = (level: number): string => {
  const filled = Math.round((level / 100) * barWidth);

  return "█".repeat(filled) + "░".repeat(barWidth - filled);
};

/**
 * Where the checkout's critter runs, said from this terminal: here, in another
 * terminal open in the same checkout, or nowhere yet.
 */
const placeOf = (
  crib: RunningCrib,
  runnerId: string,
  holder: string | null,
  nowMs: number,
): string => {
  if (holder === runnerId) {
    return "Running here";
  }

  const other = crib.runners.find((runner) => runner.id === holder && isLive(runner, nowMs));

  return other === undefined ? "Waiting to start" : "Running in another terminal in this checkout";
};

/**
 * The checkout's critter as the terminal shows it at `nowMs`: its needs
 * replayed to the shared clock's minute, as every player sees them.
 */
export const critterLines = (
  crib: RunningCrib,
  checkout: Checkout,
  runnerId: string,
  nowMs: number,
): CritterLines | null => {
  const critter = crib.critters.find(({ id }) => id === checkout.home);

  if (critter === undefined) {
    return null;
  }

  const minute = minuteAt(crib.clock, nowMs);
  const { levels, tending } = needsAt(
    critter.needs,
    critter.status,
    minute,
    breaksOf(critter),
    critter.meal,
  );
  const doing =
    mealActivity(critter.meal, minute) ??
    bathActivity(
      critter.id,
      { levels, tending },
      crib.furniture.map(({ kind }) => kind),
    );

  return {
    name: critter.name,
    species: critter.species,
    place: placeOf(crib, runnerId, critter.runner, nowMs),
    status: doing ?? (tending === null ? statusWords[critter.status] : needSpecs[tending].activity),
    needs: needOrder.map((need) => {
      const level = Math.round(levels[need]);

      return { label: needSpecs[need].label, bar: bar(level), level };
    }),
  };
};
