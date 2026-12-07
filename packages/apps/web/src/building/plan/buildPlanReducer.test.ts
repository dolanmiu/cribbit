import { describe, expect, it } from "vitest";

import { runSegments } from "../walls/wallRun";
import { createSegment, segmentKey } from "../walls/wallSegment";
import { canWalkThrough, emptyPlan, openingAt } from "./buildPlan";
import { buildPlanReducer } from "./buildPlanReducer";

const north = runSegments({ x: 0, z: 0 }, { x: 3, z: 0 });
const diagonal = createSegment({ x: 0, z: 0 }, { x: 1, z: 1 });
const crossing = createSegment({ x: 1, z: 0 }, { x: 0, z: 1 });
const middle = segmentKey(north[1]);

const walled = buildPlanReducer(emptyPlan, { type: "raiseWalls", segments: north });

describe("buildPlanReducer", () => {
  it("merges overlapping runs into one wall", () => {
    const plan = buildPlanReducer(walled, {
      type: "raiseWalls",
      segments: runSegments({ x: 2, z: 0 }, { x: 4, z: 0 }),
    });

    expect(Object.keys(plan.walls)).toEqual(["0,0:1,0", "1,0:2,0", "2,0:3,0", "3,0:4,0"]);
  });

  it("refuses a run whose diagonal would cross one already standing", () => {
    const plan = buildPlanReducer(emptyPlan, { type: "raiseWalls", segments: [diagonal] });

    expect(buildPlanReducer(plan, { type: "raiseWalls", segments: [crossing] })).toBe(plan);
  });

  it("fits, swaps and removes openings only where a wall stands", () => {
    const withDoor = buildPlanReducer(walled, { type: "fitOpening", key: middle, kind: "door" });
    const withWindow = buildPlanReducer(withDoor, {
      type: "fitOpening",
      key: middle,
      kind: "window",
    });
    const bare = buildPlanReducer(withWindow, { type: "removeOpening", key: middle });

    expect(openingAt(withDoor, middle)).toBe("door");
    expect(openingAt(withWindow, middle)).toBe("window");
    expect(openingAt(bare, middle)).toBeNull();
    expect(buildPlanReducer(emptyPlan, { type: "fitOpening", key: middle, kind: "door" })).toBe(
      emptyPlan,
    );
  });

  it("takes a wall's fitting down with it", () => {
    const withDoor = buildPlanReducer(walled, { type: "fitOpening", key: middle, kind: "door" });
    const plan = buildPlanReducer(withDoor, { type: "removeWalls", keys: [middle] });

    expect(Object.keys(plan.walls)).toEqual(["0,0:1,0", "2,0:3,0"]);
    expect(plan.openings).toEqual({});
  });
});

describe("canWalkThrough", () => {
  it("lets people through open ground and doors, but not walls or windows", () => {
    const withDoor = buildPlanReducer(walled, { type: "fitOpening", key: middle, kind: "door" });
    const withWindow = buildPlanReducer(walled, {
      type: "fitOpening",
      key: middle,
      kind: "window",
    });

    expect(canWalkThrough(emptyPlan, north[1])).toBe(true);
    expect(canWalkThrough(walled, north[1])).toBe(false);
    expect(canWalkThrough(withDoor, north[1])).toBe(true);
    expect(canWalkThrough(withWindow, north[1])).toBe(false);
  });
});
