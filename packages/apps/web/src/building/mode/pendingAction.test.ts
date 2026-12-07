import { describe, expect, it } from "vitest";

import type { Lot } from "../grid/lot";
import { createBuildModeState } from "./buildModeState";
import { pendingAction } from "./pendingAction";

const lot: Lot = { minX: 0, minZ: 0, maxX: 4, maxZ: 4 };

describe("pendingAction", () => {
  it("does nothing when the cursor does not suit the tool", () => {
    const state = createBuildModeState(lot);
    const run = { kind: "run", start: { x: 0, z: 0 }, end: { x: 2, z: 0 } } as const;
    const wall = { kind: "wall", key: "0,0:1,0" } as const;

    expect(pendingAction({ ...state, tool: "door", cursor: run })).toBeNull();
    expect(pendingAction({ ...state, tool: "wall", cursor: wall })).toBeNull();
    expect(
      pendingAction({ ...state, cursor: { kind: "corner", point: { x: 1, z: 1 } } }),
    ).toBeNull();
    expect(pendingAction({ ...state, cursor: run })).toEqual({
      type: "raiseWalls",
      segments: [
        { from: { x: 0, z: 0 }, to: { x: 1, z: 0 } },
        { from: { x: 1, z: 0 }, to: { x: 2, z: 0 } },
      ],
    });
  });
});
