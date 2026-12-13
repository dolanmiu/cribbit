import {
  type CritterNeeds,
  findLowestNeed,
  lowBelow,
  type NeedKind,
  needOrder,
  needSpecs,
} from "@cribbit/crib";

/** How a need's bar reads at a glance: running out, getting there, or fine. */
export type NeedBand = "low" | "fair" | "good";

const goodFrom = 60;

/**
 * Bands a level for colouring its bar. A low bar is the critter asking for a
 * little attention: it stays low for a while before the critter sees to it.
 */
export const bandOf = (level: number): NeedBand => {
  if (level < lowBelow) {
    return "low";
  }

  return level < goodFrom ? "fair" : "good";
};

/**
 * The need a critter is running low on and not yet seeing to, if any. It is the
 * one worth a glance from the roster: a need being tended is already in hand.
 */
export const findUnmetNeed = (needs: CritterNeeds): NeedKind | null => {
  const waiting = needOrder.filter((kind) => kind !== needs.tending);
  const lowest = findLowestNeed(needs.levels, waiting);

  return bandOf(needs.levels[lowest]) === "low" ? lowest : null;
};

/** Moods by average fullness, best first; anything below the last is worn out. */
const moods: readonly (readonly [atLeast: number, mood: string])[] = [
  [75, "Feeling great"],
  [55, "Content"],
  [35, "A little frazzled"],
];

/**
 * One line on how a critter is. What it is doing about a need comes first,
 * because that explains a bar on the rise, and a meal it's making or its wash
 * (`doing`) says which step of it; then a need running low, which explains a
 * bar in terracotta; otherwise its overall mood.
 */
export const describeMood = (needs: CritterNeeds, doing: string | null = null): string => {
  if (doing !== null) {
    return doing;
  }

  if (needs.tending !== null) {
    return needSpecs[needs.tending].activity;
  }

  const unmet = findUnmetNeed(needs);

  if (unmet !== null) {
    return needSpecs[unmet].lowMood;
  }

  const total = needOrder.reduce((sum, kind) => sum + needs.levels[kind], 0);
  const average = total / needOrder.length;
  const match = moods.find(([atLeast]) => average >= atLeast);

  return match ? match[1] : "Worn out";
};
