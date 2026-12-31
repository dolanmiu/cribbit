import type { GroceryKind } from "./grocery";
import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/** Every dish a critter can make, by name; `dishSpecs` in `@punktown/crib` says what goes in each. */
export const dishKinds = [
  "scrambled-eggs",
  "omelette",
  "pancakes",
  "porridge",
  "bolognese",
  "tomato-soup",
  "pumpkin-soup",
  "roast-chicken",
  "baked-salmon",
  "curry",
  "stir-fry",
  "fried-rice",
  "fish-fingers",
  "pizza",
  "dumplings",
  "beans-on-toast",
  "jacket-potato",
  "bacon-sandwich",
  "sausage-mash",
  "toastie",
  "quesadilla",
  "lentil-stew",
  "risotto",
  "pasta-bake",
  "cake",
  "waffles",
  "salad",
  "fruit-salad",
  "smoothie",
  "cereal",
  "sundae",
] as const;

export type DishKind = (typeof dishKinds)[number];

/** The most groceries one dish takes. */
export const mostInADish = 6;

/**
 * The meal a critter last made, under `cribs/{cribId}/meals/{critterId}`:
 * the dish, the groceries it took out of the larder, and the meadow minute
 * it went to fetch them. A meal of its own rather than a field of the
 * critter's, so critters stored before there were meals need nothing filled
 * in. Its runner writes it in the same write that takes the groceries, and
 * every player steps the meal on from `startedAt` as it does needs; the next
 * meal writes over it.
 */
export type MealDocument = {
  readonly dish: DishKind;
  readonly with: readonly GroceryKind[];
  readonly startedAt: number;
  readonly cookedBy: string;
  readonly cookedAt: Timestamp;
};

export const mealSchema: DocumentSchema<MealDocument> = {
  dish: { kind: "oneOf", values: dishKinds },
  with: { kind: "list", maxSize: mostInADish },
  startedAt: { kind: "int", min: 0, max: limits.minute },
  cookedBy: { kind: "string", maxLength: limits.id },
  cookedAt: { kind: "timestamp" },
};
