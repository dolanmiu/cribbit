import { describe, expect, it } from "vitest";

import type { Lot } from "../grid/lot";
import { type BuildPlan, emptyPlan } from "../plan/buildPlan";
import { type BuildAction, buildPlanReducer } from "../plan/buildPlanReducer";
import { runSegments } from "../walls/wallRun";
import { createSegment, segmentKey } from "../walls/wallSegment";
import { getNavNeighbours } from "./navNeighbours";
import { type NavNode, navNodeCentre, navNodeKey } from "./navNode";

const area: Lot = { minX: 0, minZ: 0, maxX: 4, maxZ: 4 };

function plan(...actions: BuildAction[]): BuildPlan {
  return actions.reduce(buildPlanReducer, emptyPlan);
}

function neighbourKeys(built: BuildPlan, node: NavNode): string[] {
  return getNavNeighbours(built, area, node).map(navNodeKey).sort();
}

/** Everywhere reachable from a start, the way a path-finder would explore. */
function reachable(built: BuildPlan, start: NavNode): Set<string> {
  const seen = new Map([[navNodeKey(start), start]]);
  const queue = [start];

  for (let node = queue.shift(); node !== undefined; node = queue.shift()) {
    for (const next of getNavNeighbours(built, area, node)) {
      if (!seen.has(navNodeKey(next))) {
        seen.set(navNodeKey(next), next);
        queue.push(next);
      }
    }
  }

  return new Set(seen.keys());
}

const room = runSegments({ x: 1, z: 1 }, { x: 3, z: 1 })
  .concat(runSegments({ x: 3, z: 1 }, { x: 3, z: 3 }))
  .concat(runSegments({ x: 3, z: 3 }, { x: 1, z: 3 }))
  .concat(runSegments({ x: 1, z: 3 }, { x: 1, z: 1 }));
const doorway = segmentKey(room[0]);
const inside: NavNode = { x: 1, z: 1, quadrant: "south" };
const outside: NavNode = { x: 0, z: 0, quadrant: "north" };

describe("getNavNeighbours", () => {
  it("joins a quarter to its two neighbouring quarters and the tile across its edge", () => {
    expect(neighbourKeys(emptyPlan, { x: 1, z: 1, quadrant: "north" })).toEqual([
      "1,0,south",
      "1,1,east",
      "1,1,west",
    ]);
  });

  it("does not step off the navigable area", () => {
    expect(neighbourKeys(emptyPlan, { x: 3, z: 3, quadrant: "east" })).toEqual([
      "3,3,north",
      "3,3,south",
    ]);
  });

  it("seals a walled room until a door is fitted, but not for a window", () => {
    const sealed = plan({ type: "raiseWalls", segments: room });
    const withWindow = plan(
      { type: "raiseWalls", segments: room },
      { type: "fitOpening", key: doorway, kind: "window" },
    );
    const withDoor = plan(
      { type: "raiseWalls", segments: room },
      { type: "fitOpening", key: doorway, kind: "door" },
    );

    expect(reachable(sealed, inside).has(navNodeKey(outside))).toBe(false);
    expect(reachable(withWindow, inside).has(navNodeKey(outside))).toBe(false);
    expect(reachable(withDoor, inside).has(navNodeKey(outside))).toBe(true);
  });

  it("splits a tile in two along a diagonal wall", () => {
    const fallingSouth = createSegment({ x: 0, z: 0 }, { x: 1, z: 1 });
    const risingNorth = createSegment({ x: 1, z: 0 }, { x: 0, z: 1 });

    expect(
      neighbourKeys(plan({ type: "raiseWalls", segments: [fallingSouth] }), {
        x: 0,
        z: 0,
        quadrant: "north",
      }),
    ).toEqual(["0,0,east"]);
    expect(
      neighbourKeys(plan({ type: "raiseWalls", segments: [risingNorth] }), {
        x: 0,
        z: 0,
        quadrant: "south",
      }),
    ).toEqual(["0,0,east", "0,1,north"]);
  });

  it("cuts a region off with a diagonal wall and reopens it with a diagonal door", () => {
    // With the area's edge on two sides, a diagonal across the corner tile encloses half of it.
    const corner = createSegment({ x: 0, z: 1 }, { x: 1, z: 0 });
    const sealed = plan({ type: "raiseWalls", segments: [corner] });
    const opened = plan(
      { type: "raiseWalls", segments: [corner] },
      { type: "fitOpening", key: segmentKey(corner), kind: "door" },
    );
    const nook: NavNode = { x: 0, z: 0, quadrant: "north" };

    expect(reachable(sealed, nook)).toEqual(new Set(["0,0,north", "0,0,west"]));
    expect(reachable(opened, nook).has("3,3,south")).toBe(true);
  });
});

describe("navNodeCentre", () => {
  it("stands a person at the centroid of their quarter", () => {
    expect(navNodeCentre({ x: 2, z: 1, quadrant: "north" })).toEqual({ x: 2.5, z: 1.5 - 1 / 3 });
    expect(navNodeCentre({ x: 2, z: 1, quadrant: "east" })).toEqual({ x: 2.5 + 1 / 3, z: 1.5 });
    expect(navNodeCentre({ x: 2, z: 1, quadrant: "south" })).toEqual({ x: 2.5, z: 1.5 + 1 / 3 });
    expect(navNodeCentre({ x: 2, z: 1, quadrant: "west" })).toEqual({ x: 2.5 - 1 / 3, z: 1.5 });
  });
});
