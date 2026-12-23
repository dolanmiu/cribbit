import { describe, expect, it } from "vitest";

import { fitOpening, openingRoom, openingSpan } from "@cribbit/crib/ground";

import { built, fitted, p, wallBetween } from "../planFixtures.test-utils";

const wall0 = built([p(0, 0), p(4, 0)]);
const wall = wallBetween(wall0, p(0, 0), p(4, 0));
const plan = fitted(wall0, wall, "door", 2);

describe("fitOpening", () => {
  it("fits a fitting where it is wanted when there is room", () => {
    expect(fitOpening(plan, wall, "window", 3.5, null)).toBe(3.5);
  });

  it("slides a fitting clear of the wall's ends and of other fittings", () => {
    expect(fitOpening(plan, wall, "window", 3.95, null)).toBeCloseTo(4 - openingRoom.endGap - 0.28);
    expect(fitOpening(plan, wall, "window", 2.2, null)).toBeCloseTo(
      2 + 0.31 + openingRoom.between + 0.28,
    );
    expect(fitOpening(plan, wall, "window", 1.9, null)).toBeCloseTo(
      2 - 0.31 - openingRoom.between - 0.28,
    );
  });

  it("lets a fitting being moved ignore itself", () => {
    const door = Object.keys(plan.openings)[0];

    expect(fitOpening(plan, wall, "door", 2.2, door)).toBe(2.2);
  });

  it("finds no room on a wall too short for the fitting", () => {
    const stub = built([p(0, 0), p(0.6, 0)]);

    expect(fitOpening(stub, wallBetween(stub, p(0, 0), p(0.6, 0)), "door", 0.3, null)).toBeNull();
  });

  it("spans a fitting's width about its centre", () => {
    expect(openingSpan("door", 1)).toEqual([0.69, 1.31]);
  });
});
