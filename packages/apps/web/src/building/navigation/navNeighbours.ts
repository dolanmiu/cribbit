import { type GridPoint, offsetPoint } from "../grid/gridPoint";
import { containsTile, type Lot } from "../grid/lot";
import { type BuildPlan, canWalkThrough } from "../plan/buildPlan";
import { createSegment, type WallSegment } from "../walls/wallSegment";
import type { NavNode, Quadrant } from "./navNode";

type InnerLink = {
  readonly quadrant: Quadrant;
  /** The tile corner where the half-diagonal between the two quarters ends. */
  readonly corner: GridPoint;
};

type OuterLink = {
  readonly step: GridPoint;
  readonly enters: Quadrant;
  /** The tile edge crossed, as corner offsets from the tile's north-west corner. */
  readonly edge: readonly [GridPoint, GridPoint];
};

/** Neighbouring quarters of one tile meet along a half-diagonal ending in a corner. */
const innerLinks: Readonly<Record<Quadrant, readonly InnerLink[]>> = {
  north: [
    { quadrant: "east", corner: { x: 1, z: 0 } },
    { quadrant: "west", corner: { x: 0, z: 0 } },
  ],
  east: [
    { quadrant: "north", corner: { x: 1, z: 0 } },
    { quadrant: "south", corner: { x: 1, z: 1 } },
  ],
  south: [
    { quadrant: "east", corner: { x: 1, z: 1 } },
    { quadrant: "west", corner: { x: 0, z: 1 } },
  ],
  west: [
    { quadrant: "south", corner: { x: 0, z: 1 } },
    { quadrant: "north", corner: { x: 0, z: 0 } },
  ],
};

/** Each quarter touches exactly one tile edge, and through it one neighbouring tile. */
const outerLinks: Readonly<Record<Quadrant, OuterLink>> = {
  north: {
    step: { x: 0, z: -1 },
    enters: "south",
    edge: [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
    ],
  },
  east: {
    step: { x: 1, z: 0 },
    enters: "west",
    edge: [
      { x: 1, z: 0 },
      { x: 1, z: 1 },
    ],
  },
  south: {
    step: { x: 0, z: 1 },
    enters: "north",
    edge: [
      { x: 0, z: 1 },
      { x: 1, z: 1 },
    ],
  },
  west: {
    step: { x: -1, z: 0 },
    enters: "east",
    edge: [
      { x: 0, z: 0 },
      { x: 0, z: 1 },
    ],
  },
};

/** The tile diagonal that passes through one of its corners. */
function diagonalThrough(tile: GridPoint, corner: GridPoint): WallSegment {
  return createSegment(offsetPoint(tile, corner), {
    x: tile.x + 1 - corner.x,
    z: tile.z + 1 - corner.z,
  });
}

/**
 * The moves a person can make from one quarter-tile. A path-finder needs only this
 * and a distance, so walls, doors and windows shape every route without the
 * path-finder knowing they exist. Moves never leave `area`.
 */
export function getNavNeighbours(plan: BuildPlan, area: Lot, node: NavNode): NavNode[] {
  const tile = { x: node.x, z: node.z };
  const inner = innerLinks[node.quadrant]
    .filter((link) => canWalkThrough(plan, diagonalThrough(tile, link.corner)))
    .map((link) => ({ ...tile, quadrant: link.quadrant }));
  const outer = outerLinks[node.quadrant];
  const nextTile = offsetPoint(tile, outer.step);
  const edge = createSegment(offsetPoint(tile, outer.edge[0]), offsetPoint(tile, outer.edge[1]));
  const across =
    containsTile(area, nextTile) && canWalkThrough(plan, edge)
      ? [{ ...nextTile, quadrant: outer.enters }]
      : [];

  return [...inner, ...across];
}
