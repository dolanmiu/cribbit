import { type NeedKind, outdoorPastime } from "@cribbit/crib";

import type { PlacedFurniture } from "../../furniture/footprint";
import type { Pose } from "../walking/poses";
import { pondPoses, takeBathSeat } from "./bathPlaces";
import type { PlaceableCritter } from "./critterPlaces";
import { pastimePoses, takeFunSeat, takePastimeSeat } from "./funPlaces";
import { atPiece, type TakeSeat, usedFor, type WorldSeat } from "./furnishedHome";
import { type Cooking, stepsFor } from "./kitchenPlaces";
import { type NeedSeat, needSeat, needSpots, swimSeat } from "./needSpots";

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
  /** How many critters are already out in the meadow for each need, or for a swim in the pond. */
  readonly outside: Map<NeedKind | "swim", number>;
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

  return seat === null ? null : { seat, pose: needSpots[tending].pose };
};

/** The next spot out in the meadow for `place`, which the critter then takes. */
const goOutside = (
  { outside }: NeedPlacing,
  place: NeedKind | "swim",
  spotFor: (turn: number) => NeedSeat,
  pose: Pose,
): NeedPlace => {
  const turn = outside.get(place) ?? 0;

  outside.set(place, turn + 1);

  return { spot: spotFor(turn), pose };
};

/**
 * Where a critter seeing to `tending` goes, and what it does there. Making a
 * meal, it goes to the piece for each step; washing, to the shower or bath,
 * towel rail and basin (`takeBathSeat`). Sent somewhere by someone, it goes
 * there if there's room, watching a television from a sofa that faces it.
 * Otherwise it takes the first free seat at a piece for the need, for fun at
 * the kind of piece it likes best; and with none free, it goes out into the
 * meadow: to the need's spot, the pond to wash or swim, or the butterflies.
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

    return bath === null
      ? goOutside(placing, "hygiene", (turn) => needSeat("hygiene", turn), pondPoses[bathing])
      : { ...bath, cooking: null };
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

    const outdoors = outdoorPastime(id);

    return outdoors === "pond"
      ? goOutside(placing, "swim", swimSeat, pastimePoses.pond)
      : goOutside(placing, "fun", (turn) => needSeat("fun", turn), pastimePoses.butterflies);
  }

  const built = takeSeat(usedFor((use) => "need" in use && use.need === tending));

  return built === null
    ? goOutside(placing, tending, (turn) => needSeat(tending, turn), needSpots[tending].pose)
    : { seat: built, pose: needSpots[tending].pose, cooking: null };
};
