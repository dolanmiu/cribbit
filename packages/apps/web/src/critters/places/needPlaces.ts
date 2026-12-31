import { type NeedKind, outdoorPastime } from "@punktown/crib";
import {
  atPiece,
  householdScale,
  needPoses,
  type NeedSeat,
  type PlacedFurniture,
  type Pose,
  seatAt,
  type TakeSeat,
  usedFor,
  type Vec2,
  type WorldSeat,
  type Yard,
} from "@punktown/crib/ground";

import { seaPoses, takeBathSeat } from "./bathPlaces";
import type { PlaceableCritter } from "./critterPlaces";
import { pastimePoses, takeFunSeat, takePastimeSeat } from "./funPlaces";
import { type Cooking, stepsFor } from "./kitchenPlaces";

/**
 * Where a critter seeing to a need goes: a seat at a piece, maybe for a step
 * of a meal, or a spot out in the meadow.
 */
export type NeedPlace =
  | {
      readonly seat: WorldSeat;
      readonly pose: Pose;
      readonly cooking: Cooking | null;
      /** The television it watches from the seat, when the seat is at another piece. */
      readonly watching?: string;
    }
  | { readonly spot: NeedSeat; readonly pose: Pose };

/** What finding critters somewhere for their needs shares across the household. */
export type NeedPlacing = {
  readonly takeSeat: TakeSeat;
  readonly pieces: readonly PlacedFurniture[];
  /** The household's own spots for a break, and the sea. */
  readonly yard: Yard;
  /** How many critters are already out in the meadow for each need, or in the sea. */
  readonly outside: Map<NeedKind | "sea", number>;
};

/** The first free seat for a step of a meal, or for what will do instead. */
const takeKitchenSeat = (takeSeat: TakeSeat, { step }: Cooking): WorldSeat | null => {
  for (const instead of stepsFor[step]) {
    const seat = takeSeat(usedFor((use) => "kitchen" in use && use.kitchen === instead));

    if (seat !== null) {
      return seat;
    }
  }

  return null;
};

/** A seat at the piece someone sent a critter to, if there's room, and what it does there. */
const takeSentSeat = (takeSeat: TakeSeat, piece: PlacedFurniture, tending: NeedKind) => {
  if (tending === "fun") {
    return takePastimeSeat(takeSeat, piece);
  }

  const seat = takeSeat(atPiece(piece.id));

  return seat === null ? null : { seat, pose: needPoses[tending] };
};

/** Facing the camera, which looks across the meadow from the front right. */
const towardYou = Math.PI / 4;

/** How far along another critter stands where one already does. */
const squeeze = 0.4 * householdScale;

/** The `turn`th of `places`, squeezing in a little further along once they've all been taken. */
const placeIn = (places: readonly Vec2[], turn: number): NeedSeat => {
  const { x, z } = places[turn % places.length];
  const lap = Math.floor(turn / places.length) * squeeze;

  return { at: { x: x + lap, z: z + lap }, facing: towardYou };
};

/** How many critters went to `place` before this one, which it then joins. */
const turnAt = ({ outside }: NeedPlacing, place: NeedKind | "sea"): number => {
  const turn = outside.get(place) ?? 0;

  outside.set(place, turn + 1);

  return turn;
};

/**
 * The next place out in the meadow to see to a need: its own spot, or
 * wherever there is to sit until there's land enough for one.
 */
const goOutside = (placing: NeedPlacing, need: NeedKind): NeedPlace => {
  const { breaks, resting } = placing.yard;
  const spot = need === "hygiene" ? undefined : breaks[need];
  const turn = turnAt(placing, need);

  return {
    spot: spot === undefined ? placeIn(resting, turn) : seatAt(spot, turn),
    pose: needPoses[need],
  };
};

/** The next bit of sea to swim or wash in, or somewhere dry where it has all been built over. */
const goToSea = (placing: NeedPlacing, pose: Pose): NeedPlace => {
  const { swimming, resting } = placing.yard;

  return {
    spot: placeIn(swimming.length > 0 ? swimming : resting, turnAt(placing, "sea")),
    pose,
  };
};

/**
 * Where a critter seeing to `tending` goes, and what it does there. Making a
 * meal, it goes to the piece for each step; washing, to the shower or bath,
 * towel rail and basin (`takeBathSeat`). Sent somewhere by someone, it goes
 * there if there's room, watching a television from a sofa that faces it.
 * Otherwise it takes the first free seat at a piece for the need, for fun at
 * the kind of piece it likes best; and with none free, it goes out into the
 * meadow: to the need's spot, the sea to wash or swim, or the butterflies.
 */
export const needPlace = (
  critter: PlaceableCritter,
  tending: NeedKind,
  placing: NeedPlacing,
): NeedPlace => {
  const { id, sentTo = null } = critter;
  const { takeSeat, pieces } = placing;
  const cooking = tending === "hunger" ? (critter.cooking ?? null) : null;
  const kitchen = cooking === null ? null : takeKitchenSeat(takeSeat, cooking);

  if (cooking !== null && kitchen !== null) {
    return { seat: kitchen, pose: cooking.pose, cooking };
  }

  const bathing = tending === "hygiene" ? (critter.bathing ?? null) : null;

  if (bathing !== null) {
    const bath = takeBathSeat(takeSeat, id, bathing, sentTo);

    return bath === null ? goToSea(placing, seaPoses[bathing]) : { ...bath, cooking: null };
  }

  const piece = pieces.find((candidate) => candidate.id === sentTo);
  const sent = piece === undefined ? null : takeSentSeat(takeSeat, piece, tending);

  if (sent !== null) {
    return { ...sent, cooking: null };
  }

  if (tending === "fun") {
    const fun = takeFunSeat(takeSeat, id, pieces);

    if (fun !== null) {
      return { ...fun, cooking: null };
    }

    return outdoorPastime(id) === "sea" && placing.yard.swimming.length > 0
      ? goToSea(placing, pastimePoses.sea)
      : goOutside(placing, "fun");
  }

  const built = takeSeat(usedFor((use) => "need" in use && use.need === tending));

  return built === null
    ? tending === "hygiene"
      ? goToSea(placing, needPoses.hygiene)
      : goOutside(placing, tending)
    : { seat: built, pose: needPoses[tending], cooking: null };
};
