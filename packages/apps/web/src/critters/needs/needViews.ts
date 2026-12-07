import { type CritterNeeds, findLowestNeed, lowBelow, needOrder, needSpecs } from "./needs";

/** How a need's bar reads at a glance: running out, getting there, or fine. */
export type NeedBand = "low" | "fair" | "good";

const goodFrom = 60;

/**
 * Bands a level for colouring its bar. A low bar is the critter asking for a
 * little attention: it stays low for a while before the critter sees to it.
 */
export function bandOf(level: number): NeedBand {
  if (level < lowBelow) {
    return "low";
  }

  return level < goodFrom ? "fair" : "good";
}

/** Moods by average fullness, best first; anything below the last is worn out. */
const moods: readonly (readonly [atLeast: number, mood: string])[] = [
  [75, "Feeling great"],
  [55, "Content"],
  [35, "A little frazzled"],
];

/**
 * One line on how a critter is. What it is doing about a need comes first,
 * because that explains a bar on the rise; then a need running low, which
 * explains a bar in terracotta; otherwise its overall mood.
 */
export function describeMood(needs: CritterNeeds): string {
  if (needs.tending !== null) {
    return needSpecs[needs.tending].activity;
  }

  const lowest = findLowestNeed(needs.levels);

  if (bandOf(needs.levels[lowest]) === "low") {
    return needSpecs[lowest].lowMood;
  }

  const total = needOrder.reduce((sum, kind) => sum + needs.levels[kind], 0);
  const average = total / needOrder.length;
  const match = moods.find(([atLeast]) => average >= atLeast);

  return match ? match[1] : "Worn out";
}
