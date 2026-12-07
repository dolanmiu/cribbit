import { describe, expect, it } from "vitest";

import type { Lot } from "../grid/lot";
import { buildPlanReducer } from "../plan/buildPlanReducer";
import { createSegment } from "../walls/wallSegment";
import { createBuildModeState } from "./buildModeState";
import { describeBuildNote } from "./buildNote";

const lot: Lot = { minX: 0, minZ: 0, maxX: 4, maxZ: 4 };
const diagonal = createSegment({ x: 0, z: 0 }, { x: 1, z: 1 });
const state = createBuildModeState(
  lot,
  buildPlanReducer(
    buildPlanReducer(createBuildModeState(lot).plan, { type: "raiseWalls", segments: [diagonal] }),
    { type: "fitOpening", key: "0,0:1,1", kind: "door" },
  ),
);

describe("describeBuildNote", () => {
  it("shows the active tool's hint by default", () => {
    expect(describeBuildNote(state, null)).toBe("Drag between grid points to raise a wall");
    expect(describeBuildNote({ ...state, tool: "window" }, null)).toBe(
      "Click a wall to fit a window",
    );
  });

  it("explains why a wall will not go up", () => {
    const crossing = createSegment({ x: 1, z: 0 }, { x: 0, z: 1 });

    expect(describeBuildNote(state, { type: "raiseWalls", segments: [crossing] })).toBe(
      "Walls can't cross a diagonal wall",
    );
  });

  it("names the fitting a click would take out", () => {
    expect(
      describeBuildNote({ ...state, tool: "remove" }, { type: "removeOpening", key: "0,0:1,1" }),
    ).toBe("Click to take out this door");
  });
});
