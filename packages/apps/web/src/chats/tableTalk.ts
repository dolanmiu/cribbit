import { dishSpecs, furnitureSpecs, type StoredMeal } from "@punktown/crib";
import type { FurnitureKind } from "@punktown/models";

import { phaseOf } from "../critters/phaseOf";
import type { Speech } from "./speech";

/** How long each line of table talk stays up before the next critter says something, in ms. */
export const talkEveryMs = 5000;

/** What critters say over a meal, whatever they're eating. */
const smallTalk: readonly string[] = [
  "This is lovely.",
  "Could you pass the salt?",
  "How did your task go?",
  "I fixed a flaky test today!",
  "Mmm, still warm.",
  "Who's washing up?",
  "Seconds, anyone?",
  "The meadow looks lovely today.",
  "I'm saving room for pudding.",
  "Did you see the treasure we found?",
  "My agent read the whole codebase this morning.",
  "We should do this more often.",
];

/** What a critter says of its own dish: "Mmm, an omelette!" */
const ofDish = (meal: StoredMeal): string => {
  const { name } = dishSpecs[meal.dish];

  return `Mmm, ${name.charAt(0).toLowerCase()}${name.slice(1)}!`;
};

/** A whole number from `text`, the same for every player. */
const hashOf = (text: string): number => {
  return [...text].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 7);
};

/**
 * What critters eating at the same table say to each other at `nowMs`: at
 * each table with more than one of them sat at it, one at a time takes a
 * turn, every `talkEveryMs`, with a little small talk or a word about what
 * they're eating. It follows from who's at the table and the real clock
 * alone, so every player hears the same, and nothing is written.
 */
export const tableTalk = (
  tables: ReadonlyMap<string, readonly string[]>,
  meals: ReadonlyMap<string, StoredMeal | null>,
  nowMs: number,
): Speech[] => {
  return [...tables].flatMap(([tableId, diners]) => {
    if (diners.length < 2) {
      return [];
    }

    const round = Math.floor(nowMs / talkEveryMs + phaseOf(tableId, talkEveryMs) / talkEveryMs);
    const critterId = diners[round % diners.length];
    const pick = hashOf(`${tableId}:${round}`) % (smallTalk.length + 1);
    const meal = meals.get(critterId) ?? null;
    const words =
      pick === smallTalk.length && meal !== null
        ? ofDish(meal)
        : smallTalk[pick % smallTalk.length];

    return [{ critterId, words }];
  });
};

/**
 * Who's sat at each table critters eat at, by the table's id, from who's
 * using each piece of furniture (`users`).
 */
export const diningTables = (
  furniture: readonly { readonly id: string; readonly kind: FurnitureKind }[],
  users: ReadonlyMap<string, readonly string[]>,
): ReadonlyMap<string, readonly string[]> => {
  return new Map(
    furniture.flatMap(({ id, kind }) =>
      furnitureSpecs[kind].uses.some((use) => "kitchen" in use && use.kitchen === "dine")
        ? [[id, users.get(id) ?? []] as const]
        : [],
    ),
  );
};
