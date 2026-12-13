import { describe, expect, it } from "vitest";

import { petDoingAt } from "./petDay";
import { petLevelsAt, playEvery, playMinutes } from "./petNeeds";
import { mealFor, mealsFor, type StoredPet, suggestedPetName, toysOwned } from "./pets";

const mochi: StoredPet = {
  id: "mochi",
  name: "Mochi",
  species: "cat",
  coat: "ginger",
  adoptedAt: 0,
  fedAt: 600,
  ate: "tuna-tin",
};

const hour = 60;

describe("a pet's needs", () => {
  it("gets hungry slowly from its last meal", () => {
    expect(petLevelsAt(mochi, 0, 600).fed).toBe(100);
    expect(petLevelsAt(mochi, 0, 600 + 5 * hour).fed).toBe(80);
    expect(petLevelsAt(mochi, 0, 600 + 40 * hour).fed).toBe(0);
  });

  it("gets bored with nothing to play with, but keeps happy with a toy of its own", () => {
    const later = 30 * hour;

    expect(petLevelsAt(mochi, 0, later).play).toBe(10);
    expect(petLevelsAt(mochi, 1, later).play).toBeGreaterThanOrEqual(
      100 - (3 * playEvery(1)) / hour,
    );
  });
});

describe("what a pet eats", () => {
  it("eats only what the crib has in for its kind, and nothing without any", () => {
    const stock = { "tuna-tin": 2, "dog-kibble": 4, "yarn-ball": 1 };

    expect(mealFor(mochi, stock, 900)).toBe("tuna-tin");
    expect(mealFor(mochi, { "dog-kibble": 4 }, 900)).toBeNull();
    expect(mealsFor(stock, "cat")).toBe(2);
    expect(toysOwned(stock, "cat")).toEqual(["yarn-ball"]);
    expect(toysOwned(stock, "dog")).toEqual([]);
  });

  it("suggests a name for a new pet that nobody in the crib has", () => {
    expect(suggestedPetName([], "dog")).toBe("Bean");
    expect(suggestedPetName([{ name: "Mochi" }, { name: "Pepper" }], "cat")).toBe("Miso");
  });
});

describe("a pet's day", () => {
  const minutes = Array.from({ length: 24 * hour }, (_, minute) => 2000 + minute);

  it("eats just after it's fed, and waits by its bowl when it's hungry with nothing in", () => {
    expect(petDoingAt(mochi, [], true, 605)).toEqual({
      kind: "eating",
      food: "tuna-tin",
      since: 5,
    });
    expect(petDoingAt(mochi, [], false, 600 + 20 * hour).kind).toBe("waiting");
  });

  it("plays with its toys now and then, naps, and otherwise potters about", () => {
    const fed = { ...mochi, fedAt: 2000 + 24 * hour };
    const kinds = new Set(
      minutes.map((minute) => petDoingAt(fed, ["yarn-ball"], true, minute - 30 * hour).kind),
    );
    const day = minutes.map((minute) => petDoingAt(fed, ["yarn-ball", "toy-mouse"], true, minute));
    const games = day.filter((doing) => doing.kind === "playing");

    expect([...kinds].sort()).toEqual(["napping", "playing", "pottering"]);
    expect(games.length).toBe((24 * hour * playMinutes) / playEvery(2));
    expect(new Set(games.map((doing) => doing.kind === "playing" && doing.toy))).toEqual(
      new Set(["yarn-ball", "toy-mouse"]),
    );
    expect(day.some((doing) => doing.kind === "playing")).toBe(true);
    expect(petDoingAt(fed, [], true, 5000)).toEqual(petDoingAt(fed, [], true, 5000));
    expect(minutes.some((minute) => petDoingAt(fed, [], true, minute).kind === "playing")).toBe(
      false,
    );
  });
});
