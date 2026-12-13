import { funOrder, type Pastime, pastimeAt } from "@cribbit/crib";

import type { Vec2 } from "../../building/geometry/vec2";
import type { PlacedFurniture } from "../../furniture/footprint";
import type { Pose } from "../walking/poses";
import { atPiece, type TakeSeat, type WorldSeat } from "./furnishedHome";

/**
 * What a critter does at each pastime: plays with the toys, sits watching
 * the television, leans over the pool table with a cue, swims in the pool or
 * the pond, gazes into a fish tank or a terrarium, or chases the butterflies.
 */
export const pastimePoses: Readonly<Record<Pastime, Pose>> = {
  toys: "play",
  telly: "watch",
  pool: "cue",
  swim: "swim",
  fish: "gaze",
  terrarium: "gaze",
  butterflies: "play",
  pond: "swim",
};

/** How far away a seat can be to watch a television from, and how far off straight ahead it can face, in radians. */
const watchFrom = { reach: 3.6, squint: 0.7 } as const;

/** Whether a critter sitting in `seat` faces the screen at `screen`, near enough to watch it. */
const facesScreen = (seat: WorldSeat, screen: Vec2): boolean => {
  const across = screen.x - seat.at.x;
  const along = screen.z - seat.at.z;

  if (Math.hypot(across, along) > watchFrom.reach) {
    return false;
  }

  const off = Math.atan2(across, along) - seat.facing;

  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= watchFrom.squint;
};

/** Whether a seat is somewhere to sit back in: a sofa, an armchair or a beanbag. */
const isComfy = (seat: WorldSeat): boolean => {
  return seat.uses.some((use) => "need" in use && use.need === "comfort");
};

/**
 * The first free seat to watch the television `tv` from: a sofa or a chair
 * that faces it, or else the floor in front of it.
 */
const takeWatchSeat = (takeSeat: TakeSeat, tv: PlacedFurniture): WorldSeat | null => {
  return takeSeat((seat) => isComfy(seat) && facesScreen(seat, tv.at)) ?? takeSeat(atPiece(tv.id));
};

/**
 * A seat to have some fun in, and what the critter does there, with the
 * television it watches from it when the seat is at another piece, a sofa
 * facing the screen, say.
 */
export type FunSeat = { readonly seat: WorldSeat; readonly pose: Pose; readonly watching?: string };

/** The first free seat for fun at `piece`, and what the critter does there, or `null` if it's full or for something else. */
export const takePastimeSeat = (takeSeat: TakeSeat, piece: PlacedFurniture): FunSeat | null => {
  const pastime = pastimeAt[piece.kind];

  if (pastime === undefined) {
    return null;
  }

  const seat = piece.kind === "tv" ? takeWatchSeat(takeSeat, piece) : takeSeat(atPiece(piece.id));

  if (seat === null) {
    return null;
  }

  const pose = pastimePoses[pastime];

  return seat.furnitureId === piece.id ? { seat, pose } : { seat, pose, watching: piece.id };
};

/**
 * The first free seat for fun among `pieces`, at the kind of piece
 * `critterId` likes best first, or `null` with none free, when it goes out
 * into the meadow instead.
 */
export const takeFunSeat = (
  takeSeat: TakeSeat,
  critterId: string,
  pieces: readonly PlacedFurniture[],
): FunSeat | null => {
  for (const kind of funOrder(
    critterId,
    pieces.map((piece) => piece.kind),
  )) {
    for (const piece of pieces.filter((candidate) => candidate.kind === kind)) {
      const taken = takePastimeSeat(takeSeat, piece);

      if (taken !== null) {
        return taken;
      }
    }
  }

  return null;
};
