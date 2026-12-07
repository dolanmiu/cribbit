import { describe, expect, it } from "vitest";

import type { Lot } from "../grid/lot";
import { openingAt } from "../plan/buildPlan";
import { buildModeReducer } from "./buildModeReducer";
import { type BuildModeEvent, type BuildModeState, createBuildModeState } from "./buildModeState";
import type { BuildTool } from "./buildTools";

const lot: Lot = { minX: 0, minZ: 0, maxX: 6, maxZ: 6 };

function play(state: BuildModeState, ...events: BuildModeEvent[]): BuildModeState {
  return events.reduce(buildModeReducer, state);
}

function drag(from: { x: number; z: number }, to: { x: number; z: number }): BuildModeEvent[] {
  return [
    { type: "pressGround", point: from },
    { type: "hoverGround", point: to },
    { type: "releaseGround" },
  ];
}

function withTool(tool: BuildTool, state = createBuildModeState(lot)): BuildModeState {
  return buildModeReducer(state, { type: "selectTool", tool });
}

const walled = play(createBuildModeState(lot), ...drag({ x: 1, z: 1 }, { x: 4, z: 1 }));

describe("buildModeReducer", () => {
  it("marks the nearest corner while the wall tool hovers the ground", () => {
    const state = play(createBuildModeState(lot), {
      type: "hoverGround",
      point: { x: 2.3, z: 3.8 },
    });

    expect(state.cursor).toEqual({ kind: "corner", point: { x: 2, z: 4 } });
    expect(play(state, { type: "leaveGround" }).cursor).toEqual({ kind: "idle" });
  });

  it("keeps the same state while the pointer stays on one corner", () => {
    const state = play(createBuildModeState(lot), { type: "hoverGround", point: { x: 2, z: 4 } });

    expect(play(state, { type: "hoverGround", point: { x: 2.2, z: 3.9 } })).toBe(state);
  });

  it("raises a dragged run of walls and leaves the cursor where it was let go", () => {
    expect(Object.keys(walled.plan.walls)).toEqual(["1,1:2,1", "2,1:3,1", "3,1:4,1"]);
    expect(walled.cursor).toEqual({ kind: "corner", point: { x: 4, z: 1 } });
  });

  it("keeps a run alive when the pointer leaves the ground, and drops it on cancel", () => {
    const dragging = play(
      createBuildModeState(lot),
      { type: "pressGround", point: { x: 1, z: 1 } },
      { type: "leaveGround" },
    );

    expect(dragging.cursor.kind).toBe("run");
    expect(play(dragging, { type: "cancel" }, { type: "releaseGround" }).plan).toBe(dragging.plan);
  });

  it("builds nothing from a click that never became a drag", () => {
    const state = play(createBuildModeState(lot), ...drag({ x: 2, z: 2 }, { x: 2.2, z: 2.1 }));

    expect(state.plan.walls).toEqual({});
  });

  it("fits doors and windows into the wall the pointer is over", () => {
    const door = play(
      withTool("door", walled),
      { type: "hoverGround", point: { x: 1, z: 1 } },
      { type: "pressGround", point: { x: 1, z: 1 } },
      { type: "hoverWall", key: "2,1:3,1" },
      { type: "clickWall", key: "2,1:3,1" },
    );
    const window = play(withTool("window", door), { type: "clickWall", key: "1,1:2,1" });

    expect(door.cursor).toEqual({ kind: "wall", key: "2,1:3,1" });
    expect(openingAt(door.plan, "2,1:3,1")).toBe("door");
    expect(openingAt(window.plan, "1,1:2,1")).toBe("window");
    expect(play(door, { type: "hoverGround", point: { x: 5, z: 5 } }).cursor).toEqual({
      kind: "idle",
    });
  });

  it("only lets go of a wall when the pointer leaves that same wall", () => {
    const hovering = play(withTool("door", walled), { type: "hoverWall", key: "1,1:2,1" });

    expect(play(hovering, { type: "leaveWall", key: "2,1:3,1" })).toBe(hovering);
    expect(play(hovering, { type: "leaveWall", key: "1,1:2,1" }).cursor).toEqual({ kind: "idle" });
  });

  it("leaves walls alone while the wall tool is active", () => {
    const state = play(withTool("wall", walled), { type: "hoverWall", key: "1,1:2,1" });

    expect(play(state, { type: "clickWall", key: "1,1:2,1" })).toBe(state);
  });

  it("removes a fitting before the wall around it", () => {
    const door = play(withTool("door", walled), { type: "clickWall", key: "2,1:3,1" });
    const remove = withTool("remove", door);
    const noDoor = play(remove, { type: "clickWall", key: "2,1:3,1" });
    const noWall = play(noDoor, { type: "clickWall", key: "2,1:3,1" });

    expect(openingAt(noDoor.plan, "2,1:3,1")).toBeNull();
    expect(Object.keys(noDoor.plan.walls)).toHaveLength(3);
    expect(Object.keys(noWall.plan.walls)).toEqual(["1,1:2,1", "3,1:4,1"]);
  });

  it("knocks down every wall along a dragged run with the remove tool", () => {
    const state = play(withTool("remove", walled), ...drag({ x: 0, z: 1 }, { x: 3, z: 1 }));

    expect(Object.keys(state.plan.walls)).toEqual(["3,1:4,1"]);
  });

  it("ignores walls while a run is being dragged", () => {
    const dragging = play(withTool("remove", walled), {
      type: "pressGround",
      point: { x: 0, z: 1 },
    });

    expect(play(dragging, { type: "hoverWall", key: "1,1:2,1" })).toBe(dragging);
    expect(play(dragging, { type: "clickWall", key: "1,1:2,1" })).toBe(dragging);
  });

  it("forgets the cursor when the tool changes", () => {
    const hovering = play(withTool("remove", walled), { type: "hoverWall", key: "1,1:2,1" });

    expect(withTool("wall", hovering).cursor).toEqual({ kind: "idle" });
  });
});
