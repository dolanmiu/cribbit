import { type Path, pathLength, slicePath } from "../geometry/polyline";
import type { Vec2 } from "../geometry/vec2";
import { openingSpan } from "../openings/openingFit";
import { openingSpecs } from "../openings/openingKind";
import { type BuildPlan, openingsOn } from "../plan/buildPlan";

/** A straight piece of wall nobody can step across, or of shore nobody steps off if they can help it. */
export type NavBlocker = {
  readonly from: Vec2;
  readonly to: Vec2;
  /** Whether it's only the water's edge, which a critter crosses, swimming, where there's no way round. */
  readonly shore?: true;
};

const piecesOf = (path: Path): NavBlocker[] => {
  return path.slice(1).map((to, index) => ({ from: path[index], to }));
};

/**
 * Every stretch of wall that stops a step, with the gaps of passable fittings
 * left out. Doors let people through and windows do not, as `openingSpecs` says,
 * so navigation never needs to know about fittings itself.
 */
export const navBlockers = (plan: BuildPlan): NavBlocker[] => {
  return Object.values(plan.walls).flatMap((wall) => {
    const gaps = openingsOn(plan, wall.id)
      .filter((opening) => openingSpecs[opening.kind].passable)
      .flatMap((opening) => openingSpan(opening.kind, opening.offset));
    const edges = [0, ...gaps, pathLength(wall.path)];

    return edges
      .filter((_, index) => index % 2 === 0)
      .flatMap((from, index) => piecesOf(slicePath(wall.path, from, edges[index * 2 + 1])));
  });
};
