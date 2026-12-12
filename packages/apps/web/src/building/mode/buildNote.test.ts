import { describe, expect, it } from "vitest";

import { built, fitted, p, wallBetween } from "../planFixtures.test-utils";
import { describeBuildNote } from "./buildNote";
import type { BuildTool } from "./buildTools";
import { dragAlong, pointer, pondLot, run, stateWith } from "./modeFixtures.test-utils";
import { pendingAction } from "./pendingAction";

const plain = built([p(1, 2), p(5, 2)], [p(1, 1), p(1.5, 1)]);
const wall = wallBetween(plain, p(1, 2), p(5, 2));
const stub = wallBetween(plain, p(1, 1), p(1.5, 1));
const plan = fitted(plain, wall, "window", 1);

const noteOver = (tool: BuildTool, x: number, z: number, over: string | null) => {
  const state = {
    ...stateWith(plan, tool),
    cursor: { kind: "hover", pointer: pointer(p(x, z), over) },
  } as const;

  return describeBuildNote(state, pendingAction(state));
};

describe("describeBuildNote", () => {
  it("gives the tool's hint by default", () => {
    expect(describeBuildNote(stateWith(plan, "wall"), null)).toBe(
      "Drag to draw a wall, or hold Shift for a straight one",
    );
    expect(noteOver("wall", 2, 2, wall)).toBe(
      "Drag to draw a wall, or hold Shift for a straight one",
    );
    expect(noteOver("remove", 4, 2, wall)).toBe(
      "Click a wall or fitting to remove it, or drag across walls",
    );
    expect(noteOver("door", 4, 2, "gone")).toBe("Click a wall to fit a door, and drag to slide it");
    expect(noteOver("door", 4, 3, null)).toBe("Click a wall to fit a door, and drag to slide it");
  });

  it("says when a wall being drawn stops at the meadow's own things", () => {
    const drawing = { ...stateWith(plan, "wall"), lot: pondLot };
    const intoThePond = run(drawing, ...dragAlong(p(1, 4), p(4, 1)).slice(0, -1));

    expect(describeBuildNote(intoThePond, pendingAction(intoThePond))).toBe(
      "Walls stop at the pond",
    );

    const alongside = run(drawing, ...dragAlong(p(1, 4), p(6, 4)).slice(0, -1));

    expect(describeBuildNote(alongside, pendingAction(alongside))).toBe(
      "Drag to draw a wall, or hold Shift for a straight one",
    );
  });

  it("says when a wall has no room for a fitting", () => {
    expect(noteOver("door", 1.2, 1, stub)).toBe("No room for a door here");
  });

  it("says what pressing a fitting would do", () => {
    expect(noteOver("door", 2, 2, wall)).toBe("Drag to slide this window");
    expect(noteOver("remove", 2, 2, wall)).toBe("Click to take out this window");
  });
});
