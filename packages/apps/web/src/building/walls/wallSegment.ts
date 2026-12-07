import { type GridPoint, pointKey } from "../grid/gridPoint";

/**
 * One tile-length of wall between two neighbouring corners: along a grid line or
 * across a tile's diagonal. Longer walls are stored as runs of these so doors,
 * windows and navigation can all reason one tile edge at a time.
 */
export type WallSegment = {
  readonly from: GridPoint;
  readonly to: GridPoint;
};

/** Identifies a segment regardless of which end it was drawn from. */
export type SegmentKey = string;

/**
 * The eight unit steps a wall may take, ordered anticlockwise by angle from +x so
 * an angle can be rounded straight to an index.
 */
export const wallDirections: readonly GridPoint[] = [
  { x: 1, z: 0 },
  { x: 1, z: 1 },
  { x: 0, z: 1 },
  { x: -1, z: 1 },
  { x: -1, z: 0 },
  { x: -1, z: -1 },
  { x: 0, z: -1 },
  { x: 1, z: -1 },
];

/** Orders the ends canonically, so a wall drawn either way is the same wall. */
export function createSegment(a: GridPoint, b: GridPoint): WallSegment {
  const aFirst = a.x < b.x || (a.x === b.x && a.z < b.z);

  return aFirst ? { from: a, to: b } : { from: b, to: a };
}

export function segmentKey(segment: WallSegment): SegmentKey {
  return `${pointKey(segment.from)}:${pointKey(segment.to)}`;
}

export function isDiagonal(segment: WallSegment): boolean {
  return segment.from.x !== segment.to.x && segment.from.z !== segment.to.z;
}

/**
 * Two diagonals in one tile would pass through each other, so this is the wall
 * that must be absent for a diagonal to stand. Straight walls never cross.
 */
export function crossingDiagonal(segment: WallSegment): WallSegment | null {
  if (!isDiagonal(segment)) {
    return null;
  }

  // Canonical diagonals always run west to east, so only their z direction varies.
  const { x } = segment.from;
  const z = Math.min(segment.from.z, segment.to.z);
  const fallsSouth = segment.from.z < segment.to.z;

  return fallsSouth
    ? createSegment({ x, z: z + 1 }, { x: x + 1, z })
    : createSegment({ x, z }, { x: x + 1, z: z + 1 });
}
