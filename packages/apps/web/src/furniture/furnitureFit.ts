import { segmentCrossing } from "../building/geometry/crossings";
import type { Vec2 } from "../building/geometry/vec2";
import { fixtureUnder } from "../building/lot/fixtures";
import type { Lot } from "../building/lot/lot";
import type { BuildPlan } from "../building/plan/buildPlan";
import { wallSize } from "../Structures/wallGeometry";
import { type Footprint, footprintOf, overlaps, type PlacedFurniture } from "./footprint";

/** What a piece has to fit round: the lot's edge and fixtures, the walls and the other pieces. */
export type FurnitureWorld = {
  readonly lot: Lot;
  readonly plan: BuildPlan;
  readonly furniture: readonly PlacedFurniture[];
};

/** Why a piece can't go somewhere. */
export type Misfit = "off the lot" | "on a fixture" | "across a wall" | "on another piece";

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

/**
 * Why `spot` can't take its piece, or `null` where it fits: wholly on the
 * lot and off the meadow's own things, clear of every wall (doors and
 * windows included, so nothing blocks a doorway), and clear of every other
 * piece.
 */
export const misfitOf = (spot: FurnitureSpot, world: FurnitureWorld): Misfit | null => {
  const footprint = footprintOf(spot);
  const { lot } = world;

  if (
    footprint.minX < lot.minX ||
    footprint.maxX > lot.maxX ||
    footprint.minZ < lot.minZ ||
    footprint.maxZ > lot.maxZ
  ) {
    return "off the lot";
  }

  if (fixtureUnder(footprint, lot.fixtures) !== null) {
    return "on a fixture";
  }

  const clearOfWalls = grow(footprint, wallSize.thickness / 2);
  const onAWall = Object.values(world.plan.walls).some(({ path }) =>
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
