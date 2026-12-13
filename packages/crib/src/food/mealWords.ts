import { dishSpecs } from "./dishes";
import { type MealStage, mealStageAt, type StoredMeal } from "./meal";

/** "An omelette" as it reads mid-sentence: "an omelette". */
const midSentence = (name: string): string => {
  return name.charAt(0).toLowerCase() + name.slice(1);
};

/** What a critter at each stage of a meal is doing, given the dish it's making. */
const stageWords: Readonly<Record<MealStage, (meal: StoredMeal) => string>> = {
  fetch: ({ dish }) => `Fetching what goes in ${midSentence(dishSpecs[dish].name)}`,
  prep: ({ dish }) =>
    dishSpecs[dish].prep === "mix"
      ? `Mixing up ${midSentence(dishSpecs[dish].name)}`
      : `Chopping for ${midSentence(dishSpecs[dish].name)}`,
  cook: ({ dish }) => {
    const name = midSentence(dishSpecs[dish].name);

    switch (dishSpecs[dish].cook?.on) {
      case "oven":
        return `Baking ${name} in the oven`;
      case "microwave":
        return `Warming ${name} in the microwave`;
      default:
        return `Cooking ${name} on the hob`;
    }
  },
  plate: ({ dish }) => `Plating up ${midSentence(dishSpecs[dish].name)}`,
  eat: ({ dish }) => `Eating ${midSentence(dishSpecs[dish].name)}`,
  wash: () => "Washing up",
};

/**
 * What a critter making `meal` is doing at `minute`, in the HUD's words, or
 * `null` when it isn't making one, so the web app and the terminal say alike
 * that it's cooking a curry on the hob rather than having a snack.
 */
export const mealActivity = (meal: StoredMeal | null, minute: number): string | null => {
  const stage = mealStageAt(meal, minute);

  return stage === null || meal === null ? null : stageWords[stage](meal);
};
