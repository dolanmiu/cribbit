import type { Path } from "./geometry/polyline";
import type { Vec2 } from "./geometry/vec2";
import type { OpeningKind } from "./openings/openingKind";
import { type BuildPlan, emptyPlan, type WallId } from "./plan/buildPlan";

/** A point on the ground, so tests read as geometry. */
export const p = (x: number, z: number): Vec2 => ({ x, z });

/** A square's four sides, anticlockwise from its corner, each a wall of its own. */
export const sides = (x: number, z: number, size: number): Path[] => {
  const corners = [p(x, z), p(x + size, z), p(x + size, z + size), p(x, z + size)];

  return corners.map((corner, index) => [corner, corners[(index + 1) % corners.length]]);
};

/**
 * A plan with a wall along each path, named `w0`, `w1` and so on in the order
 * given. The web app builds plans a gesture at a time; here only where the
 * walls stand matters.
 */
export const walled = (...paths: readonly Path[]): BuildPlan => ({
  ...emptyPlan,
  walls: Object.fromEntries(
    paths.map((path, index) => [
      `w${index}`,
      { id: `w${index}`, from: `n${index}`, to: `m${index}`, path },
    ]),
  ),
});

/** `plan` with a fitting set `offset` along one of its walls. */
export const fitted = (
  plan: BuildPlan,
  wall: WallId,
  kind: OpeningKind,
  offset: number,
): BuildPlan => ({
  ...plan,
  openings: { ...plan.openings, o0: { id: "o0", wall, kind, offset } },
});
