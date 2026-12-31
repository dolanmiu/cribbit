import { describe, expect, it } from "vitest";

import { mostOfOneSupply } from "@punktown/models";

import { mostToBuy, petBasketCost, petBasketLines, stockOf } from "./petSupplies";
import { placedPlants, plantingOf, plantLines, plantRoomOf, plantsIn } from "./plantings";

describe("the pet shop", () => {
  it("adds a basket up, a line for each supply in the shop's order", () => {
    const basket = { "water-lily": 1, eelgrass: 2, hornwort: 0 };

    expect(petBasketCost(basket)).toBe(1 * 8 + 2 * 4);
    expect(petBasketLines(basket)).toEqual([
      { kind: "eelgrass", count: 2 },
      { kind: "water-lily", count: 1 },
    ]);
    expect(petBasketCost({})).toBe(0);
  });

  it("counts what the town has, and stops a basket at what it can keep", () => {
    const stock = { eelgrass: mostOfOneSupply - 2 };

    expect(stockOf(stock, "eelgrass")).toBe(mostOfOneSupply - 2);
    expect(stockOf(stock, "moss-ball")).toBe(0);
    expect(mostToBuy(stock, "eelgrass")).toBe(2);
    expect(mostToBuy(stock, "moss-ball")).toBe(mostOfOneSupply);
  });
});

describe("planting a tank", () => {
  const plantings = [{ furnitureId: "tank-1", plants: { "moss-ball": 1, eelgrass: 2 } }];

  it("finds a tank's planting, and none for a tank with nothing planted", () => {
    expect(plantingOf(plantings, "tank-1")).toBe(plantings[0]);
    expect(plantingOf(plantings, "tank-2")).toBeNull();
  });

  it("lists every plant in a tank from the back to the front, so each keeps its spot", () => {
    expect(plantsIn(plantings[0])).toEqual(["eelgrass", "eelgrass", "moss-ball"]);
    expect(plantsIn(null)).toEqual([]);
  });

  it("arranges each plant where it grows, taking that place's spots in turn", () => {
    expect(placedPlants(["eelgrass", "hornwort", "moss-ball", "water-lily", "moss-ball"])).toEqual([
      { kind: "eelgrass", place: "back", nth: 0 },
      { kind: "hornwort", place: "back", nth: 1 },
      { kind: "moss-ball", place: "front", nth: 0 },
      { kind: "water-lily", place: "surface", nth: 0 },
      { kind: "moss-ball", place: "front", nth: 1 },
    ]);
  });

  it("gives each aquarium room by its size, and a terrarium none", () => {
    expect(plantRoomOf("fishbowl")).toBe(2);
    expect(plantRoomOf("fish-tank")).toBe(4);
    expect(plantRoomOf("aquarium")).toBe(7);
    expect(plantRoomOf("terrarium")).toBe(0);
  });

  it("lists each plant at home or in a tank, and how many", () => {
    expect(plantLines({ hornwort: 2, eelgrass: 0 })).toEqual([{ kind: "hornwort", count: 2 }]);
  });
});
