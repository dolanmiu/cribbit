import {
  type Footprint,
  footprintOf,
  type HomePlan,
  isAfloat,
  isOnFlight,
  meadowGrid,
  meadowLot,
  onStorey,
  overlaps,
  type PlacedFurniture,
  plotUnder,
  segmentCrossing,
  stairsOf,
  standingPlan,
  storeyOf,
  type Vec2,
} from "@punktown/crib/ground";

import { wallSize } from "../Structures/wallGeometry";

/** What a piece has to fit in: the land there is, what's built on it, and the other pieces. */
export type FurnitureWorld = {
  readonly home: HomePlan;
  readonly furniture: readonly PlacedFurniture[];
};

/** Why a piece can't go somewhere. */
export type Misfit =
  | "off the land"
  | "off the floor"
  | "no way up"
  | "across a wall"
  | "on the stairs"
  | "on another piece";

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

/** Whether there's something to stand on, as `isStanding` says at a place, under the whole of `footprint`. */
const isAllStanding = (
  { minX, maxX, minZ, maxZ }: Footprint,
  isStanding: (at: Vec2) => boolean,
): boolean => {
  const across = Math.max(1, Math.ceil((maxX - minX) / footing));
  const down = Math.max(1, Math.ceil((maxZ - minZ) / footing));

  return Array.from({ length: (across + 1) * (down + 1) }, (_, index) => ({
    x: minX + ((maxX - minX) * (index % (across + 1))) / across,
    z: minZ + ((maxZ - minZ) * Math.floor(index / (across + 1))) / down,
  })).every(isStanding);
};

/**
 * Why `spot` can't take its piece, or `null` where it fits: wholly on land or
 * a pier, or upstairs on a floor critters can get up to; clear of every wall
 * (doors and windows included, so nothing blocks a doorway) and of the stairs;
 * and clear of every other piece on its floor. The stairs are where they go
 * with a piece that's being moved still where it was, so they stay put under
 * whoever's looking for somewhere else for it.
 */
export const misfitOf = (spot: FurnitureSpot, world: FurnitureWorld): Misfit | null => {
  const { home, furniture } = world;
  const footprint = footprintOf(spot);
  const storey = storeyOf(spot);

  if (
    footprint.minX < meadowLot.minX ||
    footprint.maxX > meadowLot.maxX ||
    footprint.minZ < meadowLot.minZ ||
    footprint.maxZ > meadowLot.maxZ
  ) {
    return "off the land";
  }

  if (storey === 0 && !isAllStanding(footprint, (at) => !isAfloat(home.town, at))) {
    return "off the land";
  }

  if (
    storey > 0 &&
    !isAllStanding(footprint, (at) => plotUnder(meadowGrid, home.town, at, storey) !== null)
  ) {
    return "off the floor";
  }

  const stairs = stairsOf(home, furniture);

  if (!stairs.reach(onStorey(spot.at, storey))) {
    return "no way up";
  }

  const clearOfWalls = grow(footprint, wallSize.thickness / 2);
  const onAWall = Object.values(standingPlan(home, storey).walls).some(({ path }) =>
    path.slice(1).some((to, index) => crosses(path[index], to, clearOfWalls)),
  );

  if (onAWall) {
    return "across a wall";
  }

  if (stairs.flights.some((flight) => isOnFlight(flight, spot))) {
    return "on the stairs";
  }

  const onAnother = furniture.some(
    (piece) =>
      piece.id !== spot.id && storeyOf(piece) === storey && overlaps(footprint, footprintOf(piece)),
  );

  return onAnother ? "on another piece" : null;
};
