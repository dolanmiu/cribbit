import type { GroundPoint } from "../grid/gridPoint";

/**
 * Diagonal walls cut tiles in half, so navigation works on quarter-tiles: the four
 * triangles between a tile's centre and its edges. Every wall, straight or
 * diagonal, then lies exactly on a boundary between two of them.
 */
export type Quadrant = "north" | "east" | "south" | "west";

/** A quarter-tile a person can stand in; the node type a path-finder searches over. */
export type NavNode = {
  readonly x: number;
  readonly z: number;
  readonly quadrant: Quadrant;
};

/** Each quarter's centroid, offset from its tile's centre. North faces -z. */
const quadrantOffsets: Readonly<Record<Quadrant, GroundPoint>> = {
  north: { x: 0, z: -1 / 3 },
  east: { x: 1 / 3, z: 0 },
  south: { x: 0, z: 1 / 3 },
  west: { x: -1 / 3, z: 0 },
};

/** A stable key for visited sets and score maps, since equal nodes are distinct objects. */
export function navNodeKey(node: NavNode): string {
  return `${node.x},${node.z},${node.quadrant}`;
}

/** Where a person stands in a quarter-tile, so path costs have a point to measure from. */
export function navNodeCentre(node: NavNode): GroundPoint {
  const offset = quadrantOffsets[node.quadrant];

  return { x: node.x + 0.5 + offset.x, z: node.z + 0.5 + offset.z };
}
