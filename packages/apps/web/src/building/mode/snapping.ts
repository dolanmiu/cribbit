import { closestOnPath } from "../geometry/polyline";
import { distance, type Vec2 } from "../geometry/vec2";
import type { BuildPlan } from "../plan/buildPlan";

/**
 * Where a wall being drawn will end, and whether it will join something there.
 * The scene marks a joined end differently so the builder sees walls connect.
 */
export type Anchor = {
  readonly at: Vec2;
  readonly joined: boolean;
};

/** How near the pointer must come to a joint or wall to join it. Generous, since hands wobble. */
export const snapRadius = 0.3;

const nearest = (points: readonly Vec2[], to: Vec2): Vec2 | null => {
  return points
    .filter((point) => distance(point, to) <= snapRadius)
    .reduce<Vec2 | null>(
      (best, point) => (best === null || distance(point, to) < distance(best, to) ? point : best),
      null,
    );
};

/**
 * Pulls a point onto the nearest joint, or failing that onto the nearest wall,
 * so walls drawn by hand meet exactly. `extraJoints` adds points that are not
 * built yet, such as where the current stroke began, so a loop can close.
 */
export const snapToPlan = (plan: BuildPlan, at: Vec2, extraJoints: readonly Vec2[]): Anchor => {
  const joints = [...Object.values(plan.nodes).map((node) => node.at), ...extraJoints];
  const onWalls = Object.values(plan.walls).map((wall) => closestOnPath(wall.path, at).at);
  const target = nearest(joints, at) ?? nearest(onWalls, at);

  return target === null ? { at, joined: false } : { at: target, joined: true };
};
