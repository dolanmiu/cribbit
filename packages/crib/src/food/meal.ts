import { type DishKind, dishKinds, type FurnitureKind, type GroceryKind } from "@cribbit/models";

import { furnitureSpecs, type KitchenStep } from "../furniture/catalogue";
import { type DishSpec, dishSpecs } from "./dishes";
import { countOf, type Larder } from "./larder";

/**
 * A meal a critter is making and eating, as stored: the dish, what went in
 * it, and the meadow minute it went to the fridge for it. Everything after
 * follows from the minute, so nothing more is written until the next meal.
 */
export type StoredMeal = {
  readonly dish: DishKind;
  readonly with: readonly GroceryKind[];
  readonly startedAt: number;
};

/**
 * Where a meal has got to: fetching what goes in it, getting it ready,
 * cooking it, plating it up, eating it, then washing up.
 */
export type MealStage = "fetch" | "prep" | "cook" | "plate" | "eat" | "wash";

/** How many meadow minutes each stage takes, but cooking, which the dish says. */
const stageMinutes: Readonly<Record<Exclude<MealStage, "cook">, number>> = {
  fetch: 4,
  prep: 5,
  plate: 2,
  eat: 12,
  wash: 5,
};

/** Each stage of making and eating `dish`, and how long it takes, in order. */
export const mealStages = (
  dish: DishKind,
): readonly { readonly stage: MealStage; readonly minutes: number }[] => {
  const { prep, cook }: DishSpec = dishSpecs[dish];

  return [
    { stage: "fetch", minutes: stageMinutes.fetch },
    ...(prep === null ? [] : [{ stage: "prep" as const, minutes: stageMinutes.prep }]),
    ...(cook === null ? [] : [{ stage: "cook" as const, minutes: cook.minutes }]),
    { stage: "plate", minutes: stageMinutes.plate },
    { stage: "eat", minutes: stageMinutes.eat },
    { stage: "wash", minutes: stageMinutes.wash },
  ];
};

/** How many meadow minutes a meal of `dish` takes, from the fridge to the sink. */
export const mealMinutes = (dish: DishKind): number => {
  return mealStages(dish).reduce((sum, { minutes }) => sum + minutes, 0);
};

/** What hunger comes back each meadow minute of eating: enough to fill an empty critter. */
export const eatenPerMinute = 100 / stageMinutes.eat;

/** The stage `meal` is at during meadow minute `minute`, or `null` before it starts or once it's done. */
export const mealStageAt = (meal: StoredMeal | null, minute: number): MealStage | null => {
  if (meal === null || minute < meal.startedAt) {
    return null;
  }

  let left = minute - meal.startedAt;

  for (const { stage, minutes } of mealStages(meal.dish)) {
    if (left < minutes) {
      return stage;
    }

    left -= minutes;
  }

  return null;
};

/** Whether `meal` is under way at `minute`. */
export const isMealUnderWay = (meal: StoredMeal | null, minute: number): boolean => {
  return mealStageAt(meal, minute) !== null;
};

/** The kitchen step a stage of `dish` is done at, so a critter knows which piece to go to. */
export const stepOf = (dish: DishKind, stage: MealStage): KitchenStep => {
  const { prep, cook }: DishSpec = dishSpecs[dish];

  switch (stage) {
    case "fetch":
      return "fetch";
    case "prep":
      return prep ?? "chop";
    case "cook":
      return cook?.on ?? "serve";
    case "plate":
      return "serve";
    case "eat":
      return "dine";
    case "wash":
      return "wash";
  }
};

/** The kitchen steps the crib's pieces are for. */
const stepsIn = (kinds: readonly FurnitureKind[]): ReadonlySet<KitchenStep> => {
  return new Set(
    kinds.flatMap((kind) =>
      furnitureSpecs[kind].uses.flatMap((use) => ("kitchen" in use ? [use.kitchen] : [])),
    ),
  );
};

/** Whether the crib has the pieces to make `dish`: whatever gets it ready, and what cooks it. */
const canMake = (dish: DishSpec, steps: ReadonlySet<KitchenStep>): boolean => {
  return (
    (dish.prep === null || steps.has(dish.prep)) && (dish.cook === null || steps.has(dish.cook.on))
  );
};

/**
 * What goes in `dish` from `larder`: one grocery from each of its lists, no
 * grocery twice, trying first whatever the crib has most of; or `null` if
 * there's no way to fill every list.
 */
const groceriesFor = (
  needs: DishSpec["needs"],
  larder: Larder,
  taken: readonly GroceryKind[] = [],
): GroceryKind[] | null => {
  const [choices, ...rest] = needs;

  if (choices === undefined) {
    return [...taken];
  }

  const inStock = choices
    .filter((kind) => countOf(larder, kind) > 0 && !taken.includes(kind))
    .sort((a, b) => countOf(larder, b) - countOf(larder, a));

  for (const kind of inStock) {
    const filled = groceriesFor(rest, larder, [...taken, kind]);

    if (filled !== null) {
      return filled;
    }
  }

  return null;
};

/** A whole number from `text`, the same for everyone who reads it. */
const hashOf = (text: string): number => {
  let hash = 0;

  for (const char of text) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }

  return hash;
};

/**
 * A meal critter `critterId` could make at `minute` from `larder` with the
 * crib's pieces, or `null` if there's no dish it has both the food and the
 * kitchen for. Which dish, of those it could make, follows from the critter
 * and the minute, so a household eats a little of everything.
 */
export const chooseMeal = (
  critterId: string,
  minute: number,
  larder: Larder,
  kinds: readonly FurnitureKind[],
): StoredMeal | null => {
  const steps = stepsIn(kinds);
  const possible = dishKinds.flatMap((dish) => {
    const spec = dishSpecs[dish];
    const groceries = canMake(spec, steps) ? groceriesFor(spec.needs, larder) : null;

    return groceries === null ? [] : [{ dish, with: groceries }];
  });

  if (possible.length === 0) {
    return null;
  }

  const chosen = possible[hashOf(`${critterId}:${minute}`) % possible.length];

  return { ...chosen, startedAt: minute };
};
