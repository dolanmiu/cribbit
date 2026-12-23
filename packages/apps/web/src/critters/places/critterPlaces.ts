import type { BathStage, KitchenStep, NeedKind } from "@cribbit/crib";
import {
  clampToLot,
  deskSpot,
  distance,
  type FurnishedHome,
  isTaken,
  meadowLot,
  meetingPoint,
  type Pose,
  poseAtPiece,
  poseInYard,
  type TakeSeat,
  unfurnished,
  type Vec2,
  type WorldSeat,
} from "@cribbit/crib/ground";
import type { AgentActivity, AgentErrand, AgentStatus } from "@cribbit/models";

import type { Cooking, Holding } from "./kitchenPlaces";
import { needPlace } from "./needPlaces";
import { restingSpot, wanderRound } from "./restingSpots";

/**
 * Where in the meadow a critter goes for what it is doing. `bringing` is
 * coming to you with finished work to look over, which waits in line with
 * the critters that need you, behind them.
 */
export type CritterPlace = "desk" | "station" | "furniture" | "you" | "bringing" | "rest" | "need";

/** A critter, and the spot in the meadow its status sends it to. */
export type PlacedCritter = {
  readonly id: string;
  readonly place: CritterPlace;
  /** What it does once there. */
  readonly pose: Pose;
  readonly spot: Vec2;
  /** Which way it faces there, as a turn about the vertical from facing +z. */
  readonly facing: number;
  /** How high it sits once there, in a bed or an armchair, say. */
  readonly rise: number;
  /** The piece of the crib's furniture it is using, if any. */
  readonly furnitureId: string | null;
  /**
   * The television it watches from a seat at another piece, such as a sofa
   * across the room, so the television comes on for it too; absent otherwise.
   */
  readonly watching?: string;
  /**
   * How many seconds it has to get there, where a tool waits on it; absent
   * where it can take its time.
   */
  readonly arriveIn?: number;
  /** What it carries on its way there, as it makes a meal; `null` for nothing. */
  readonly holding: Holding | null;
  /** The step of a meal it's there for, or `null` when it isn't making one. */
  readonly step: KitchenStep | null;
};

/**
 * A critter as placing it needs it: its agent's status and what the agent is
 * doing, the need it is away seeing to, and whether its agent is chatting.
 */
export type PlaceableCritter = {
  readonly id: string;
  readonly status: AgentStatus;
  readonly activity: AgentActivity | null;
  readonly tending: NeedKind | null;
  /** Whether its agent is in a chat; a critter with nothing else to do meets at the bench for it. */
  readonly chatting?: boolean;
  /** The critter at its desk with a question for it, which it stops to answer; `null` for none. */
  readonly visitor?: string | null;
  /** Whether finished work of its waits for someone to look it over. */
  readonly toLookOver?: boolean;
  /** The step of a meal it's making, while it is. */
  readonly cooking?: Cooking | null;
  /** The stage of its wash it's at, while it washes. */
  readonly bathing?: BathStage | null;
  /** The piece someone sent it to, while it's there for them. */
  readonly sentTo?: string | null;
  /** The piece its agent is using a tool at, while it is. */
  readonly workingAt?: string | null;
  /** The tool its agent is using away from its desk, and where; `null` at its desk. */
  readonly errand?: AgentErrand | null;
};

/**
 * The need a critter is seeing to, if any: the one it's away for, or a chat
 * its agent was drawn into while it had nothing else to do.
 */
const needOf = ({ status, tending, chatting = false }: PlaceableCritter): NeedKind | null => {
  return tending ?? (chatting && status === "complete" ? "social" : null);
};

/**
 * Coming to you while it waits on you comes first; then its desk, where
 * another critter has come to ask it something; then off seeing to a need
 * if it is; then working; then, once it's done, bringing you work to look
 * over if it has any, and otherwise resting. Where at work it goes depends on
 * who else is there (`critterPlaces`).
 */
const placeOf = (critter: PlaceableCritter): "desk" | "you" | "bringing" | "rest" | "need" => {
  const { status, toLookOver = false, visitor = null } = critter;

  if (status === "blocked") {
    return "you";
  }

  if (visitor !== null) {
    return "desk";
  }

  if (needOf(critter) !== null) {
    return "need";
  }

  if (status === "working") {
    return "desk";
  }

  return toLookOver ? "bringing" : "rest";
};

/** Facing the camera, which looks across the meadow from the front right. */
export const towardYou = Math.PI / 4;

/**
 * Where critters waiting on someone gather: the front of the garden, nearest
 * the viewer and clear of the critter card. They line up shoulder to shoulder across the view, alternating
 * either side of the first, and a long wait forms rows behind, staggered so
 * nobody hides anyone.
 */
const meeting = { ...meetingPoint, shoulder: 0.75, perRow: 5, back: 0.6 };

const meetingSpot = (place: number): Vec2 => {
  const inRow = place % meeting.perRow;
  const row = Math.floor(place / meeting.perRow);
  const across = Math.ceil(inRow / 2) * (inRow % 2 === 0 ? 1 : -1) + (row % 2) * 0.5;
  const step = across * meeting.shoulder;

  return clampToLot(meadowLot, {
    x: meeting.x + step - row * meeting.back,
    z: meeting.z - step - row * meeting.back,
  });
};

/**
 * Where each critter coming to you stands, in line: those that need you
 * first, nearest the front, then those bringing work to look over. Furniture
 * may stand where someone would wait; they wait a place along.
 */
const meetingSpots = (
  critters: readonly PlaceableCritter[],
  home: FurnishedHome,
): ReadonlyMap<string, Vec2> => {
  const coming = [
    ...critters.filter((critter) => placeOf(critter) === "you"),
    ...critters.filter((critter) => placeOf(critter) === "bringing"),
  ];
  const spots = new Map<string, Vec2>();
  let waiting = 0;

  for (const { id } of coming) {
    while (isTaken(home, meetingSpot(waiting)) && waiting < critters.length + 20) {
      waiting += 1;
    }

    spots.set(id, meetingSpot(waiting));
    waiting += 1;
  }

  return spots;
};

/** The errand a critter is on, if it's off using one of its agent's tools. */
const errandOf = (critter: PlaceableCritter): AgentErrand | null => {
  const { errand = null } = critter;

  return errand !== null && !errand.over && placeOf(critter) === "desk" ? errand : null;
};

/** How near a seat a critter on an errand stands for it to be the one it takes. */
const inSeat = 0.05;

/**
 * What a critter does on an errand: what the piece is for, or the yard's
 * fitting, or talking, at neither, to the critter whose desk it's at.
 */
const poseOn = (
  yard: AgentErrand["yard"],
  piece: FurnishedHome["pieces"][number] | undefined,
  workingAt: string | null,
): Pose => {
  if (piece !== undefined) {
    return poseAtPiece(piece.kind);
  }

  return yard !== null ? poseInYard(yard) : workingAt === null ? "chat" : "read";
};

/**
 * A critter using one of its agent's tools, at the piece of furniture or the
 * yard's fitting its runner sent it to, arriving as the tool starts, or at
 * another critter's desk to ask it something.
 */
const onErrand = (
  { id, workingAt = null }: PlaceableCritter,
  { yard, spot, facing, seconds }: AgentErrand,
  home: FurnishedHome,
): PlacedCritter => {
  const piece = home.pieces.find((each) => each.id === workingAt);

  return {
    id,
    place: piece === undefined ? "station" : "furniture",
    pose: poseOn(yard, piece, workingAt),
    spot,
    facing,
    rise: 0,
    furnitureId: piece?.id ?? null,
    arriveIn: seconds,
    holding: null,
    step: null,
  };
};

/** A critter using a seat at a piece of the crib's furniture, for a step of a meal if `cooking`. */
const atSeat = (
  id: string,
  place: CritterPlace,
  pose: Pose,
  seat: WorldSeat,
  cooking: Cooking | null = null,
): PlacedCritter => {
  return {
    id,
    place,
    pose,
    spot: seat.at,
    facing: seat.facing,
    rise: seat.rise,
    furnitureId: seat.furnitureId,
    holding: cooking?.holding ?? null,
    step: cooking?.step ?? null,
  };
};

/**
 * Where each critter in the crib goes for what it is doing at `nowMs`. It is
 * worked out from the critters' statuses, the needs they are seeing to, the
 * furniture in `home` and the real clock alone, so every player's meadow
 * agrees without anyone writing where a critter stands. Slots follow the
 * crib's order of critters, which is the same for everyone. Leave out `nowMs`
 * and resting critters stay put.
 *
 * A critter's desk is where it works and thinks. When its agent uses a tool
 * it goes where its runner sends it (`AgentErrand`), such as the calendar or
 * the yard's letterbox, and the tool waits until it's there. To ask another
 * critter something it goes to that one's desk, which that one comes back to,
 * whatever it was off doing, to answer. Furniture the
 * household has built comes first for needs too: a critter naps in a built
 * bed, one to a seat, before going out to the need's spot. Nobody rests or
 * waits on ground a piece covers.
 *
 * A critter seeing to a need goes where `needPlace` says: the piece for each
 * step of a meal, or the meadow's picnic table; the shower or the bath, the
 * towel rail and the basin, or the pond; wherever someone sent it; a piece
 * for fun it likes, watching a television from a sofa that faces it; or the
 * need's own spot in the meadow.
 */
export const critterPlaces = (
  critters: readonly PlaceableCritter[],
  nowMs = 0,
  home: FurnishedHome = unfurnished,
): PlacedCritter[] => {
  const meetings = meetingSpots(critters, home);
  // A seat someone's agent uses a tool from is taken, whoever comes first in the crib.
  const seated = new Set<WorldSeat>(
    critters.flatMap((critter) => {
      const errand = errandOf(critter);

      return errand === null
        ? []
        : home.seats.filter(({ at }) => distance(at, errand.spot) < inSeat);
    }),
  );

  /** The first free seat `fits` allows, which it then takes. */
  const takeSeat: TakeSeat = (fits) => {
    const seat = home.seats.find((free) => !seated.has(free) && fits(free)) ?? null;

    if (seat !== null) {
      seated.add(seat);
    }

    return seat;
  };
  const placing = { takeSeat, pieces: home.pieces, outside: new Map() };

  return critters.map((critter, slot): PlacedCritter => {
    const { id, activity } = critter;
    const place = placeOf(critter);
    const tending = needOf(critter);
    const standing = { rise: 0, furnitureId: null, holding: null, step: null };

    if (place === "desk") {
      const errand = errandOf(critter);

      if (errand !== null) {
        return onErrand(critter, errand, home);
      }

      const spot = deskSpot(slot);
      const caller = critters.find((other) => other.id === critter.visitor);
      const from = caller === undefined ? null : errandOf(caller);

      // It turns from its desk to whoever has come to ask it something.
      return from === null
        ? {
            id,
            place,
            pose: activity === "thinking" ? "ponder" : "desk",
            spot,
            facing: 0,
            ...standing,
          }
        : {
            id,
            place,
            pose: "chat",
            spot,
            facing: Math.atan2(from.spot.x - spot.x, from.spot.z - spot.z),
            ...standing,
          };
    }

    if (place === "you" || place === "bringing") {
      const spot = meetings.get(id) ?? meetingSpot(0);

      return { id, place, pose: "you", spot, facing: towardYou, ...standing };
    }

    if (place === "need" && tending !== null) {
      const found = needPlace(critter, tending, placing);

      return "seat" in found
        ? {
            ...atSeat(id, "furniture", found.pose, found.seat, found.cooking),
            ...(found.watching === undefined ? {} : { watching: found.watching }),
          }
        : {
            id,
            place,
            pose: found.pose,
            spot: found.spot.at,
            facing: found.spot.facing,
            ...standing,
          };
    }

    const round = nowMs === 0 ? 0 : wanderRound(id, nowMs);

    return {
      id,
      place,
      pose: "rest",
      spot: restingSpot(home, slot, critters.length, round),
      facing: towardYou + (((slot + round) % 3) - 1) * 0.35,
      ...standing,
    };
  });
};
