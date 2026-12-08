import { type Path, pathLength } from "../geometry/polyline";
import { distance, heading, type Vec2 } from "../geometry/vec2";
import { clampToLot, type Lot } from "../lot/lot";
import type { BuildPlan } from "../plan/buildPlan";
import { shapeStroke } from "../walls/shapeStroke";
import { type Anchor, snapToPlan } from "./snapping";

/** Straight walls turn in 15° steps, so they line up with each other without a grid. */
const straightStep = Math.PI / 12;

/** A stroke must be this long before its end may snap back to its start to close a loop. */
const closeAfter = 1;

/** Turns `to` about `from` to the nearest heading step, keeping its distance. */
const alignHeading = (from: Vec2, to: Vec2): Vec2 => {
  const angle =
    Math.round(heading({ x: to.x - from.x, z: to.z - from.z }) / straightStep) * straightStep;
  const reach = distance(from, to);

  return { x: from.x + reach * Math.cos(angle), z: from.z + reach * Math.sin(angle) };
};

/**
 * Where a stroke starts and ends once snapped. A straight wall with a free end
 * also lines up to the nearest heading step; one that joins something goes
 * exactly there instead.
 */
export const strokeEnds = (
  plan: BuildPlan,
  lot: Lot,
  points: readonly Vec2[],
  straight: boolean,
): { readonly start: Anchor; readonly end: Anchor } => {
  const start = snapToPlan(plan, points[0], []);
  const loopBack = pathLength(points) > closeAfter ? [start.at] : [];
  const end = snapToPlan(plan, points[points.length - 1], loopBack);

  if (!straight || end.joined) {
    return { start, end };
  }

  return { start, end: { at: clampToLot(lot, alignHeading(start.at, end.at)), joined: false } };
};

/** The walls a stroke would build if the builder let go now. */
export const strokePaths = (
  plan: BuildPlan,
  lot: Lot,
  points: readonly Vec2[],
  straight: boolean,
): Path[] => {
  const { start, end } = strokeEnds(plan, lot, points, straight);

  return shapeStroke([start.at, ...points.slice(1, -1), end.at], straight);
};
