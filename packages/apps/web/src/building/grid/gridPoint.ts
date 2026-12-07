/**
 * A corner where grid lines meet. Walls only ever run between corners, so every
 * structure snaps to whole numbers and two walls can only join at a shared corner.
 */
export type GridPoint = {
  readonly x: number;
  readonly z: number;
};

/** A position on the ground in world units, before anything snaps it to the grid. */
export type GroundPoint = {
  readonly x: number;
  readonly z: number;
};

/** A stable map key for a corner, since object identity differs between equal points. */
export function pointKey(point: GridPoint): string {
  return `${point.x},${point.z}`;
}

/** Walks a number of unit steps from a corner, which is how runs and tiles find their neighbours. */
export function offsetPoint(point: GridPoint, step: GridPoint, times = 1): GridPoint {
  return { x: point.x + step.x * times, z: point.z + step.z * times };
}
