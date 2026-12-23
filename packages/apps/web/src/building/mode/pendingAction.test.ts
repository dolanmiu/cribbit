import { describe, expect, it } from "vitest";

import { type BuildPlan, emptyPlan } from "@cribbit/crib/ground";

import { built, fitted, p, wallBetween } from "../planFixtures.test-utils";
import type { BuildCursor } from "./buildModeState";
import type { BuildTool } from "./buildTools";
import { pointer, stateWith } from "./modeFixtures.test-utils";
import { pendingAction } from "./pendingAction";

const plain = built([p(1, 2), p(5, 2)]);
const wall = wallBetween(plain, p(1, 2), p(5, 2));
const withWindow = fitted(plain, wall, "window", 1);

const pending = (plan: BuildPlan, tool: BuildTool, cursor: BuildCursor) => {
  return pendingAction({ ...stateWith(plan, tool), cursor });
};

const hoverAt = (x: number) => ({ kind: "hover", pointer: pointer(p(x, 2.1), wall) }) as const;

describe("pendingAction", () => {
  it("does nothing while idle or resting off walls", () => {
    expect(pending(plain, "wall", { kind: "idle" })).toBeNull();
    expect(pending(plain, "wall", hoverAt(2))).toBeNull();
    expect(pending(plain, "door", { kind: "hover", pointer: pointer(p(2, 2), null) })).toBeNull();
    expect(pending(plain, "door", { kind: "hover", pointer: pointer(p(2, 2), "gone") })).toBeNull();
  });

  it("offers a fitting where the pointer rests, slid to where it fits", () => {
    expect(pending(plain, "door", hoverAt(3))).toEqual({
      type: "fitOpening",
      id: "o4",
      wall,
      kind: "door",
      offset: 2,
    });
    expect(pending(plain, "door", hoverAt(5))).toMatchObject({ offset: 4 - 0.12 - 0.31 });
  });

  it("offers a fitting with no room where the pointer is, so it can show as blocked", () => {
    const stub = built([p(1, 1), p(1.5, 1)]);
    const short = wallBetween(stub, p(1, 1), p(1.5, 1));

    const action = pending(stub, "window", { kind: "hover", pointer: pointer(p(1.25, 1), short) });

    expect(action).toMatchObject({ type: "fitOpening", offset: 0.25 });
  });

  it("leaves a fitting under the pointer to be picked up, not doubled", () => {
    expect(pending(withWindow, "door", hoverAt(2))).toBeNull();
  });

  it("removes the fitting under the pointer before its wall", () => {
    expect(pending(withWindow, "remove", hoverAt(2))).toEqual({
      type: "remove",
      walls: [],
      openings: ["o4"],
    });
    expect(pending(withWindow, "remove", hoverAt(4))).toEqual({
      type: "remove",
      walls: [wall],
      openings: [],
    });
  });

  it("builds a drawn stroke, unless it is too short to be a wall", () => {
    expect(
      pending(emptyPlan, "wall", { kind: "stroke", points: [p(1, 1), p(1.1, 1)], straight: false }),
    ).toBeNull();
    expect(
      pending(emptyPlan, "wall", { kind: "stroke", points: [p(1, 1), p(3, 1)], straight: false }),
    ).toEqual({ type: "buildWalls", paths: [[p(1, 1), p(3, 1)]] });
  });

  it("slides a held fitting along its own wall, or keeps it put where it can't fit", () => {
    expect(pending(withWindow, "door", { kind: "slide", opening: "o4", at: p(3, 5) })).toEqual({
      type: "moveOpening",
      id: "o4",
      offset: 2,
    });

    const cramped: BuildPlan = {
      ...plain,
      openings: { o9: { id: "o9", wall, kind: "door", offset: 0.2 } },
    };

    expect(pending(cramped, "door", { kind: "slide", opening: "o9", at: p(1, 2) })).toMatchObject({
      offset: 0.12 + 0.31,
    });

    const crowded: BuildPlan = {
      ...plain,
      walls: { [wall]: { ...plain.walls[wall], path: [p(1, 2), p(1.5, 2)] } },
      openings: { o9: { id: "o9", wall, kind: "door", offset: 0.25 } },
    };

    expect(pending(crowded, "door", { kind: "slide", opening: "o9", at: p(1, 2) })).toMatchObject({
      offset: 0.25,
    });
  });

  it("sweeps away whatever an erase has gathered", () => {
    expect(
      pending(plain, "remove", { kind: "erase", origin: wall, walls: [wall], openings: [] }),
    ).toEqual({ type: "remove", walls: [wall], openings: [] });
  });
});
