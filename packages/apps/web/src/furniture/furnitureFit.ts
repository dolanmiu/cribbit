import {
  type Footprint,
  footprintOf,
  type HomePlan,
  isAfloat,
  meadowLot,
  overlaps,
  type PlacedFurniture,
  segmentCrossing,
  standingPlan,
  type Vec2,
} from "@cribbit/crib/ground";

import { wallSize } from "../Structures/wallGeometry";

/** What a piece has to fit in: the land there is, its walls, and the other pieces. */
export type FurnitureWorld = {
  readonly home: HomePlan;
  readonly furniture: readonly PlacedFurniture[];
};

/** Why a piece can't go somewhere. */
export type Misfit = "off the land" | "across a wall" | "on another piece";

/** A new piece, or one being moved, as it would stand. */
export type FurnitureSpot = Omit<PlacedFurniture, "id"> & {
  /** The piece being moved, which doesn't get in its own way, or `null` for a new one. */
  readonly id: string | null;
};

const grow = (footprint: Footprint, by: number): Footprint => {
  return {
    minX: footprint.minX - by,
    maxX: footprint.maxX + by,
    minZ: footprint.minZ - by,
    maxZ: footprint.maxZ + by,
  };
};

const inside = ({ x, z }: Vec2, footprint: Footprint): boolean => {
  return x > footprint.minX && x < footprint.maxX && z > footprint.minZ && z < footprint.maxZ;
};

/** Whether the straight piece of wall from `a` to `b` runs through `footprint`. */
const crosses = (a: Vec2, b: Vec2, footprint: Footprint): boolean => {
  const { minX, maxX, minZ, maxZ } = footprint;
  const corners = [
    { x: minX, z: minZ },
    { x: maxX, z: minZ },
    { x: maxX, z: maxZ },
    { x: minX, z: maxZ },
  ];

  return (
    inside(a, footprint) ||
    inside(b, footprint) ||
    corners.some(
      (corner, index) => segmentCrossing(a, b, corner, corners[(index + 1) % 4]) !== null,
    )
  );
};

/** How far apart the places checked for land under a piece are. */
const footing = 0.3;

/** Whether there's something dry to stand on under the whole of `footprint`. */
const isAllDry = ({ town }: HomePlan, { minX, maxX, minZ, maxZ }: Footprint): boolean => {
  const across = Math.max(1, Math.ceil((maxX - minX) / footing));
  const down = Math.max(1, Math.ceil((maxZ - minZ) / footing));

  return Array.from({ length: (across + 1) * (down + 1) }, (_, index) => ({
    x: minX + ((maxX - minX) * (index % (across + 1))) / across,
    z: minZ + ((maxZ - minZ) * Math.floor(index / (across + 1))) / down,
  })).every((at) => !isAfloat(town, at));
};

/**
 * Why `spot` can't take its piece, or `null` where it fits: wholly on land or
 * a pier, clear of every wall (doors and
 * windows included, so nothing blocks a doorway), and clear of every other
 * piece.
 */
export const misfitOf = (spot: FurnitureSpot, world: FurnitureWorld): Misfit | null => {
  const footprint = footprintOf(spot);

  if (
    footprint.minX < meadowLot.minX ||
    footprint.maxX > meadowLot.maxX ||
    footprint.minZ < meadowLot.minZ ||
    footprint.maxZ > meadowLot.maxZ ||
    !isAllDry(world.home, footprint)
  ) {
    return "off the land";
  }

  const clearOfWalls = grow(footprint, wallSize.thickness / 2);
  const onAWall = Object.values(standingPlan(world.home).walls).some(({ path }) =>
    path.slice(1).some((to, index) => crosses(path[index], to, clearOfWalls)),
  );

  if (onAWall) {
    return "across a wall";
  }

  const onAnother = world.furniture.some(
    (piece) => piece.id !== spot.id && overlaps(footprint, footprintOf(piece)),
  );

  return onAnother ? "on another piece" : null;
};
