import type { FurnitureKind } from "@cribbit/models";

import { furnitureSpecs, type FurnitureUse } from "../../furniture/catalogue";
import { type Footprint, footprintOf, type PlacedFurniture } from "../furniture/footprint";
import { segmentCrossing } from "../geometry/crossings";
import { closestOnPath } from "../geometry/polyline";
import { distance, lerp, type Vec2 } from "../geometry/vec2";
import type { BuildPlan } from "../plan/buildPlan";
import { critterReach, householdScale, toScale } from "../scale";
import { wallHalf } from "../town/walls";
import { meadowGrounds } from "../walking/meadowGrounds";

/** A seat at a piece standing in the crib, where it is in the meadow. */
export type WorldSeat = {
  readonly furnitureId: string;
  readonly kind: FurnitureKind;
  readonly uses: readonly FurnitureUse[];
  readonly at: Vec2;
  /** Which way a critter in it faces, as a turn about the vertical from facing +z. */
  readonly facing: number;
  readonly rise: number;
};

/** The furniture standing in the crib, as placing critters needs it. */
export type FurnishedHome = {
  /** Every seat a critter can get to, piece by piece in the crib's order. */
  readonly seats: readonly WorldSeat[];
  /** The ground taken by solid pieces, where nobody rests or waits. */
  readonly taken: readonly Footprint[];
  /** The pieces themselves, for a critter to find one by where it stands: a television to watch, say. */
  readonly pieces: readonly PlacedFurniture[];
};

export const unfurnished: FurnishedHome = { seats: [], taken: [], pieces: [] };

/** Takes the first free seat `fits` allows, as `critterPlaces` hands them out, one critter to a seat. */
export type TakeSeat = (fits: (seat: WorldSeat) => boolean) => WorldSeat | null;

/** Whether a seat is at a piece used for something `fits`. */
export const usedFor = (fits: (use: FurnitureUse) => boolean) => {
  return (seat: WorldSeat): boolean => seat.uses.some(fits);
};

/** Whether a seat is at the piece `furnitureId`. */
export const atPiece = (furnitureId: string) => {
  return (seat: WorldSeat): boolean => seat.furnitureId === furnitureId;
};

/** How far from a wall or another piece a seat must be for anybody to use it. */
const seatRoom = 0.2 * householdScale;

/** How far from the line a wall is built on a critter sits, to have all of itself on this side of it. */
const wallRoom = critterReach * householdScale + wallHalf;

/** The most a critter shuffles over in its seat to come clear of a wall. */
const mostShuffled = 0.2;

/**
 * How far in front of a bed or an armchair a critter gets in from, as the
 * piece is modelled: clear of the room critters keep from its sides as they
 * walk round it.
 */
const doorstep = 0.45;

/** `local`, in a piece's own frame as it's modelled, made to scale and moved to where the piece stands. */
const placed = (piece: PlacedFurniture, { x, z }: Vec2): Vec2 => {
  const local = toScale({ x, z });
  const cos = Math.cos(piece.rotation);
  const sin = Math.sin(piece.rotation);

  return {
    x: piece.at.x + local.x * cos + local.z * sin,
    z: piece.at.z - local.x * sin + local.z * cos,
  };
};

const within = ({ x, z }: Vec2, { minX, maxX, minZ, maxZ }: Footprint, margin: number): boolean => {
  return x > minX - margin && x < maxX + margin && z > minZ - margin && z < maxZ + margin;
};

/**
 * The furniture as critters use it: the seats at each piece they can reach,
 * and the ground solid pieces take. A seat pushed against a wall, into
 * another piece or off the meadow is left out, and so is a bed or armchair
 * with no room in front to get in, so nobody is sent where they can't get to.
 */
export const furnishedHome = (
  furniture: readonly PlacedFurniture[],
  plan: BuildPlan,
): FurnishedHome => {
  const solid = furniture.filter(({ kind }) => furnitureSpecs[kind].blocks !== "nothing");
  const walls = Object.values(plan.walls).map(({ path }) => path);
  const reachable = (at: Vec2, own: string) =>
    within(at, meadowGrounds, -seatRoom) &&
    !solid.some((piece) => piece.id !== own && within(at, footprintOf(piece), seatRoom)) &&
    !walls.some((path) => closestOnPath(path, at).distance < seatRoom);
  const walledOff = (from: Vec2, to: Vec2) =>
    walls.some((path) =>
      path.slice(1).some((end, index) => segmentCrossing(from, to, path[index], end) !== null),
    );

  /** `at`, or a little over from it if that's too near a wall for all of a critter to fit. */
  const clearOfWalls = (at: Vec2): Vec2 => {
    const offEach = (from: Vec2): Vec2 =>
      walls.reduce((spot, path) => {
        const wall = closestOnPath(path, spot);

        return wall.distance < 1e-6 || wall.distance >= wallRoom
          ? spot
          : lerp(wall.at, spot, wallRoom / wall.distance);
      }, from);
    // Twice, since coming clear of one wall of a corner can lead into the other.
    const clear = offEach(offEach(at));

    return distance(at, clear) <= mostShuffled ? clear : at;
  };

  const seats = furniture.flatMap((piece) => {
    const { uses, seats: local, blocks, depth } = furnitureSpecs[piece.kind];
    // A piece critters get into from the front needs room in front to get in.
    const door = placed(piece, { x: 0, z: depth / 2 + doorstep });

    if (blocks === "back and sides" && (!reachable(door, piece.id) || walledOff(piece.at, door))) {
      return [];
    }

    return local
      .map((seat) => ({
        furnitureId: piece.id,
        kind: piece.kind,
        uses,
        at: placed(piece, seat),
        facing: piece.rotation + seat.facing,
        rise: seat.rise * householdScale,
      }))
      .filter(({ at }) => reachable(at, piece.id))
      .map((seat) => ({ ...seat, at: clearOfWalls(seat.at) }));
  });

  return { seats, taken: solid.map(footprintOf), pieces: furniture };
};

/** How near a solid piece somebody standing about would be in its way: a little over half a critter. */
const standingRoom = 0.35 * householdScale;

/** Whether `spot` is on ground a solid piece takes, give or take a critter's width. */
export const isTaken = (home: FurnishedHome, spot: Vec2): boolean => {
  return home.taken.some((footprint) => within(spot, footprint, standingRoom));
};
