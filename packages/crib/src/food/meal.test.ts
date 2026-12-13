import { describe, expect, it } from "vitest";

import { chooseMeal, mealMinutes, mealStageAt, mealStages, stepOf } from "./meal";
import { mealActivity } from "./mealWords";

const omelette = { dish: "omelette", with: ["eggs", "cheese"], startedAt: 100 } as const;

describe("a meal's stages", () => {
  it("fetches, gets ready, cooks, plates up, eats and washes up, in that order", () => {
    expect(mealStages("omelette")).toEqual([
      { stage: "fetch", minutes: 4 },
      { stage: "prep", minutes: 5 },
      { stage: "cook", minutes: 5 },
      { stage: "plate", minutes: 2 },
      { stage: "eat", minutes: 12 },
      { stage: "wash", minutes: 5 },
    ]);
    expect(mealMinutes("omelette")).toBe(33);
  });

  it("leaves out getting ready or cooking where a dish needs neither", () => {
    expect(mealStages("cereal").map(({ stage }) => stage)).toEqual([
      "fetch",
      "plate",
      "eat",
      "wash",
    ]);
  });

  it("says which stage a meal is at, minute by minute, and nothing either side of it", () => {
    expect(mealStageAt(omelette, 99)).toBeNull();
    expect(mealStageAt(omelette, 100)).toBe("fetch");
    expect(mealStageAt(omelette, 104)).toBe("prep");
    expect(mealStageAt(omelette, 109)).toBe("cook");
    expect(mealStageAt(omelette, 116)).toBe("eat");
    expect(mealStageAt(omelette, 132)).toBe("wash");
    expect(mealStageAt(omelette, 133)).toBeNull();
    expect(mealStageAt(null, 100)).toBeNull();
  });

  it("sends each stage to the piece for it", () => {
    expect(
      ["fetch", "prep", "cook", "plate", "eat", "wash"].map((stage) =>
        stepOf("omelette", stage as never),
      ),
    ).toEqual(["fetch", "mix", "hob", "serve", "dine", "wash"]);
    expect(stepOf("roast-chicken", "prep")).toBe("chop");
    expect(stepOf("roast-chicken", "cook")).toBe("oven");
  });
});

describe("chooseMeal", () => {
  it("makes only what the crib has the food and the pieces for", () => {
    expect(chooseMeal("pip", 100, { eggs: 2, cheese: 1 }, ["stove"])).toBeNull();
    expect(chooseMeal("pip", 100, { eggs: 2, cheese: 1 }, ["stove", "mixer"])).toEqual(omelette);
    expect(chooseMeal("pip", 100, {}, ["stove", "mixer", "oven"])).toBeNull();
  });

  it("takes whichever will do that the crib has most of, never the same grocery twice", () => {
    const meal = chooseMeal("pip", 100, { cereal: 1, oats: 4, milk: 1 }, []);

    expect(meal).toEqual({ dish: "cereal", with: ["oats", "milk"], startedAt: 100 });
    expect(chooseMeal("pip", 100, { banana: 3, yoghurt: 1 }, ["kitchen-counter"])).toBeNull();
    expect(
      chooseMeal("pip", 100, { banana: 3, apple: 1, yoghurt: 1 }, ["kitchen-counter"])?.with,
    ).toEqual(["apple", "banana", "yoghurt"]);
  });

  it("chooses alike for everyone, but not the same dish every time", () => {
    const larder = {
      eggs: 9,
      cheese: 9,
      milk: 9,
      oats: 9,
      honey: 9,
      bread: 9,
      butter: 9,
      cereal: 9,
    };
    const kitchen = ["stove", "mixer", "microwave"] as const;
    const dishes = new Set(
      Array.from({ length: 40 }, (_, minute) => chooseMeal("pip", minute, larder, kitchen)?.dish),
    );

    expect(chooseMeal("pip", 7, larder, kitchen)).toEqual(chooseMeal("pip", 7, larder, kitchen));
    expect(dishes.size).toBeGreaterThan(2);
  });
});

describe("mealActivity", () => {
  it("says what a critter making a meal is doing, stage by stage", () => {
    expect(mealActivity(omelette, 100)).toBe("Fetching what goes in an omelette");
    expect(mealActivity(omelette, 104)).toBe("Mixing up an omelette");
    expect(mealActivity(omelette, 109)).toBe("Cooking an omelette on the hob");
    expect(mealActivity(omelette, 114)).toBe("Plating up an omelette");
    expect(mealActivity(omelette, 116)).toBe("Eating an omelette");
    expect(mealActivity(omelette, 132)).toBe("Washing up");
    expect(mealActivity(omelette, 133)).toBeNull();
    expect(
      mealActivity(
        { dish: "roast-chicken", with: ["chicken", "potato", "carrot"], startedAt: 0 },
        10,
      ),
    ).toBe("Baking roast chicken and veg in the oven");
  });
});
