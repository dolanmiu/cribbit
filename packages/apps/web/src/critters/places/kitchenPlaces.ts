import {
  type KitchenStep,
  type MealStage,
  mealStageAt,
  mealStages,
  stepOf,
  type StoredMeal,
} from "@punktown/crib";
import type { Pose } from "@punktown/crib/ground";

/**
 * What a critter making a meal carries from one step to the next: the
 * groceries out of the fridge, a bowl of what it got ready, the pan off the
 * stove, a full plate, and the dirty plate to the sink.
 */
export type Holding = "groceries" | "bowl" | "pan" | "plate" | "dirty-plate";

/** What a critter making a meal is at: the step, what it does there, and what it carries there. */
export type Cooking = {
  readonly step: KitchenStep;
  readonly pose: Pose;
  readonly holding: Holding | null;
};

/** What each stage leaves in a critter's hands, to carry to the next. */
const leaves: Readonly<Record<MealStage, Holding>> = {
  fetch: "groceries",
  prep: "bowl",
  cook: "pan",
  plate: "plate",
  eat: "dirty-plate",
  wash: "dirty-plate",
};

/** What a critter does at each step, wherever it ends up doing it. */
const poses: Readonly<Record<KitchenStep, Pose>> = {
  fetch: "fetch",
  chop: "chop",
  mix: "stir",
  hob: "stir",
  oven: "fetch",
  microwave: "fetch",
  serve: "serve",
  dine: "eat",
  wash: "wash",
};

/**
 * Where else a step can be done, in order, when the crib has no free piece
 * for it: a counter does for most, so a critter with nowhere to sit eats
 * standing up there, and one with no sink washes up there. Nothing stands in
 * for what cooks.
 */
export const stepsFor: Readonly<Record<KitchenStep, readonly KitchenStep[]>> = {
  fetch: ["fetch", "serve"],
  chop: ["chop", "serve"],
  mix: ["mix", "serve"],
  hob: ["hob"],
  oven: ["oven"],
  microwave: ["microwave"],
  serve: ["serve", "dine"],
  dine: ["dine", "serve"],
  wash: ["wash", "serve"],
};

/** What a critter making `meal` is at during `minute`, or `null` when it isn't making one. */
export const cookingAt = (meal: StoredMeal | null, minute: number): Cooking | null => {
  const stage = mealStageAt(meal, minute);

  if (meal === null || stage === null) {
    return null;
  }

  const stages = mealStages(meal.dish).map((each) => each.stage);
  const before = stages[stages.indexOf(stage) - 1];
  const step = stepOf(meal.dish, stage);

  return { step, pose: poses[step], holding: before === undefined ? null : leaves[before] };
};
