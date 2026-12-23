import { describe, expect, it } from "vitest";

import { emptyPlan, openingsOn } from "@cribbit/crib/ground";

import { built, fitted, p, wallBetween, wallEnds } from "../planFixtures.test-utils";
import { buildPlanReducer } from "./buildPlanReducer";

const across = [p(0, 0), p(4, 0)];

describe("building walls", () => {
  it("raises a free-standing wall between two new joints", () => {
    const plan = built(across);

    expect(wallEnds(plan)).toEqual(["0,0 → 4,0"]);
    expect(Object.keys(plan.nodes)).toHaveLength(2);
  });

  it("joins a wall that ends on another, splitting it there", () => {
    expect(wallEnds(built(across, [p(2, 2), p(2, 0.05)]))).toEqual([
      "0,0 → 2,0",
      "2,0 → 4,0",
      "2,2 → 2,0",
    ]);
  });

  it("splits both walls where they cross, so they share a joint", () => {
    const plan = built(across, [p(2, -2), p(2, 2)]);

    expect(wallEnds(plan)).toEqual(["0,0 → 2,0", "2,-2 → 2,0", "2,0 → 2,2", "2,0 → 4,0"]);
    expect(Object.keys(plan.nodes)).toHaveLength(5);
  });

  it("joins at a nearby joint instead of leaving a sliver of wall", () => {
    expect(wallEnds(built(across, [p(3.95, -2), p(3.95, 2)]))).toEqual([
      "0,0 → 4,0",
      "3.95,-2 → 4,0",
      "4,0 → 3.95,2",
    ]);
    expect(wallEnds(built(across, [p(3.95, 2), p(3.95, 0.07)]))).toEqual([
      "0,0 → 4,0",
      "3.95,2 → 4,0",
    ]);
    expect(wallEnds(built(across, [p(0.05, 2), p(0.05, 0.07)]))).toEqual([
      "0,0 → 4,0",
      "0.05,2 → 0,0",
    ]);
  });

  it("merges a wall that carries smoothly on from another into one, fittings and all", () => {
    const first = built([p(0, 0), p(2, 0)]);
    const withDoor = fitted(first, wallBetween(first, p(0, 0), p(2, 0)), "door", 1);
    const plan = buildPlanReducer(withDoor, { type: "buildWalls", paths: [[p(2, 0), p(4, 0.3)]] });
    const wall = wallBetween(plan, p(0, 0), p(4, 0.3));

    expect(wallEnds(plan)).toEqual(["0,0 → 4,0.3"]);
    expect(plan.walls[wall].path).toHaveLength(3);
    expect(Object.keys(plan.nodes)).toHaveLength(2);
    expect(openingsOn(plan, wall).map((opening) => opening.offset)).toEqual([1]);
  });

  it("keeps a corner where walls turn sharply", () => {
    expect(wallEnds(built([p(0, 0), p(2, 0)], [p(2, 0), p(2, 2)]))).toEqual([
      "0,0 → 2,0",
      "2,0 → 2,2",
    ]);
  });

  it("adds nothing when a wall is traced over again, either way", () => {
    const plan = built(across);

    expect(built(across, across)).toEqual(plan);
    expect(wallEnds(built(across, [p(4, 0), p(0, 0)]))).toEqual(["0,0 → 4,0"]);
  });

  it("builds a second wall between the same joints when it takes another line", () => {
    expect(wallEnds(built(across, [p(0, 0), p(2, 1), p(4, 0)]))).toHaveLength(2);
  });

  it("refuses a drag that shaped no walls", () => {
    expect(buildPlanReducer(emptyPlan, { type: "buildWalls", paths: [] })).toBe(emptyPlan);
  });
});

describe("fittings", () => {
  const plain = built(across);
  const wall = wallBetween(plain, p(0, 0), p(4, 0));
  const withDoor = fitted(plain, wall, "door", 1);

  it("fits a fitting where there is room, and numbers it", () => {
    expect(Object.values(withDoor.openings)).toEqual([{ id: "o4", wall, kind: "door", offset: 1 }]);
    expect(withDoor.nextId).toBe(plain.nextId + 1);
  });

  it("refuses a fitting with no room, no wall or a taken id", () => {
    expect(fitted(withDoor, wall, "window", 1.2)).toBe(withDoor);
    expect(fitted(withDoor, "nowhere", "window", 3)).toBe(withDoor);
    expect(
      buildPlanReducer(withDoor, { type: "fitOpening", id: "o4", wall, kind: "window", offset: 3 }),
    ).toBe(withDoor);
  });

  it("slides a fitting along its wall while it fits", () => {
    const moved = buildPlanReducer(withDoor, { type: "moveOpening", id: "o4", offset: 2.5 });

    expect(moved.openings.o4.offset).toBe(2.5);
    expect(buildPlanReducer(withDoor, { type: "moveOpening", id: "o4", offset: 0 })).toBe(withDoor);
    expect(buildPlanReducer(withDoor, { type: "moveOpening", id: "o9", offset: 2 })).toBe(withDoor);
  });

  it("moves fittings onto whichever half of a split wall holds them", () => {
    const both = fitted(withDoor, wall, "window", 3);
    const split = buildPlanReducer(both, { type: "buildWalls", paths: [[p(2, -2), p(2, 2)]] });
    const left = wallBetween(split, p(0, 0), p(2, 0));
    const right = wallBetween(split, p(2, 0), p(4, 0));

    expect(openingsOn(split, left).map((opening) => [opening.kind, opening.offset])).toEqual([
      ["door", 1],
    ]);
    expect(openingsOn(split, right).map((opening) => [opening.kind, opening.offset])).toEqual([
      ["window", 1],
    ]);
  });

  it("loses a fitting that a new wall cuts straight through", () => {
    const cut = buildPlanReducer(withDoor, {
      type: "buildWalls",
      paths: [[p(1.1, -2), p(1.1, 2)]],
    });

    expect(cut.openings).toEqual({});
  });
});

describe("removing", () => {
  it("takes out fittings and walls, clearing joints left with nothing", () => {
    const plain = built(across);
    const wall = wallBetween(plain, p(0, 0), p(4, 0));
    const withDoor = fitted(plain, wall, "door", 1);

    expect(
      buildPlanReducer(withDoor, { type: "remove", walls: [], openings: ["o4"] }).openings,
    ).toEqual({});
    expect(
      buildPlanReducer(withDoor, { type: "remove", walls: [wall, "gone"], openings: [] }),
    ).toMatchObject({ nodes: {}, walls: {}, openings: {} });
  });

  it("merges walls left carrying straight through a joint, with their fittings", () => {
    const tee = built([p(2, 0), p(0, 0)], [p(2, 0), p(2, 2)], [p(4, 0), p(2, 0)]);
    const west = wallBetween(tee, p(2, 0), p(0, 0));
    const east = wallBetween(tee, p(4, 0), p(2, 0));
    const furnished = fitted(fitted(tee, west, "door", 0.5), east, "window", 0.5);
    const stem = wallBetween(furnished, p(2, 0), p(2, 2));
    const merged = buildPlanReducer(furnished, { type: "remove", walls: [stem], openings: [] });
    const wall = wallBetween(merged, p(0, 0), p(4, 0));

    expect(wallEnds(merged)).toEqual(["0,0 → 4,0"]);
    expect(openingsOn(merged, wall).map((opening) => [opening.kind, opening.offset])).toEqual([
      ["door", 1.5],
      ["window", 3.5],
    ]);
  });
});
