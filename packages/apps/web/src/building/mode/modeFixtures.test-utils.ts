import type { Vec2 } from "../geometry/vec2";
import type { Lot } from "../lot/lot";
import type { BuildPlan, WallId } from "../plan/buildPlan";
import { buildModeReducer } from "./buildModeReducer";
import {
  type BuildModeEvent,
  type BuildModeState,
  createBuildModeState,
  type PlanPointer,
} from "./buildModeState";
import type { BuildTool } from "./buildTools";

export const testLot: Lot = { minX: 0, minZ: 0, maxX: 8, maxZ: 8, fixtures: [] };

/** The test lot with a pond on it, a box from 3 to 5 along x and 0 to 2 along z. */
export const pondLot: Lot = {
  ...testLot,
  fixtures: [{ name: "the pond", shape: { kind: "box", minX: 3, maxX: 5, minZ: 0, maxZ: 2 } }],
};

export const stateWith = (plan: BuildPlan, tool: BuildTool): BuildModeState => {
  return { ...createBuildModeState(testLot, plan), tool };
};

export const pointer = (at: Vec2, wall: WallId | null = null, shiftKey = false): PlanPointer => {
  return { at, wall, shiftKey };
};

export const move = (at: Vec2, wall: WallId | null = null, shiftKey = false): BuildModeEvent => {
  return { type: "pointerMove", pointer: pointer(at, wall, shiftKey) };
};

export const press = (at: Vec2, wall: WallId | null = null, shiftKey = false): BuildModeEvent => {
  return { type: "pointerDown", pointer: pointer(at, wall, shiftKey) };
};

export const release: BuildModeEvent = { type: "pointerUp" };

export const run = (
  state: BuildModeState,
  ...events: readonly BuildModeEvent[]
): BuildModeState => {
  return events.reduce(buildModeReducer, state);
};

/** A drag along a straight line, reported every 0.1 as a pointer would. */
export const dragAlong = (from: Vec2, to: Vec2, shiftKey = false): BuildModeEvent[] => {
  const steps = Math.round(Math.hypot(to.x - from.x, to.z - from.z) / 0.1);
  const points = Array.from({ length: steps + 1 }, (_, step) => ({
    x: from.x + ((to.x - from.x) * step) / steps,
    z: from.z + ((to.z - from.z) * step) / steps,
  }));

  return [
    press(from, null, shiftKey),
    ...points.slice(1).map((at) => move(at, null, shiftKey)),
    release,
  ];
};
