import type { Path } from "./geometry/polyline";
import { distance, type Vec2 } from "./geometry/vec2";
import type { OpeningKind } from "./openings/openingKind";
import { type BuildPlan, emptyPlan, nextOpeningId, type WallId } from "./plan/buildPlan";
import { buildPlanReducer } from "./plan/buildPlanReducer";

export const p = (x: number, z: number): Vec2 => {
  return { x, z };
};

/** A closed square path, anticlockwise in x–z, starting and ending at its corner. */
export const square = (x: number, z: number, size: number): Path => {
  return [p(x, z), p(x + size, z), p(x + size, z + size), p(x, z + size), p(x, z)];
};

/** A square's four sides as separate walls, the way a room drawn in one stroke is split. */
export const sides = (x: number, z: number, size: number): Path[] => {
  const corners = square(x, z, size);

  return corners.slice(1).map((corner, index) => [corners[index], corner]);
};

/** Builds each path as its own drag, one after another. */
export const built = (...paths: readonly Path[]): BuildPlan => {
  return paths.reduce(
    (plan, path) => buildPlanReducer(plan, { type: "buildWalls", paths: [path] }),
    emptyPlan,
  );
};

/** The wall running between two points, either way round. */
export const wallBetween = (plan: BuildPlan, a: Vec2, b: Vec2): WallId => {
  const near = (point: Vec2, target: Vec2) => distance(point, target) < 1e-6;
  const [wall] = Object.values(plan.walls).filter((candidate) => {
    const [start, end] = [candidate.path[0], candidate.path[candidate.path.length - 1]];

    return (near(start, a) && near(end, b)) || (near(start, b) && near(end, a));
  });

  return wall.id;
};

/** Fits a fitting into a wall. */
export const fitted = (
  plan: BuildPlan,
  wall: WallId,
  kind: OpeningKind,
  offset: number,
): BuildPlan => {
  return buildPlanReducer(plan, {
    type: "fitOpening",
    id: nextOpeningId(plan),
    wall,
    kind,
    offset,
  });
};

/** The walls of a plan as their paths' end points, so tests read as geometry. */
export const wallEnds = (plan: BuildPlan): string[] => {
  const label = (point: Vec2) => `${+point.x.toFixed(3)},${+point.z.toFixed(3)}`;

  return Object.values(plan.walls)
    .map((wall) => `${label(wall.path[0])} → ${label(wall.path[wall.path.length - 1])}`)
    .sort();
};
