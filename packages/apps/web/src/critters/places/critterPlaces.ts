import type { BathStage, FurnitureUse, KitchenStep, NeedKind } from "@cribbit/crib";
import type { AgentActivity, AgentStatus } from "@cribbit/models";

import type { Vec2 } from "../../building/geometry/vec2";
import { clampToLot } from "../../building/lot/lot";
import { meadowLot } from "../../building/lot/meadowLot";
import { phaseOf } from "../phaseOf";
import type { Pose } from "../walking/poses";
import { pondPoses, takeBathSeat } from "./bathPlaces";
import { type FurnishedHome, isTaken, unfurnished, type WorldSeat } from "./furnishedHome";
import { type Cooking, type Holding, stepsFor } from "./kitchenPlaces";
import { needSeat, needSpots } from "./needSpots";
import { type Station, stationFor } from "./stations";
import { deskSpot, standAt } from "./workYard";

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
  /** Whether finished work of its waits for someone to look it over. */
  readonly toLookOver?: boolean;
  /** The step of a meal it's making, while it is. */
  readonly cooking?: Cooking | null;
  /** The stage of its wash it's at, while it washes. */
  readonly bathing?: BathStage | null;
};

/**
 * The need a critter is seeing to, if any: the one it's away for, or a chat
 * its agent was drawn into while it had nothing else to do.
 */
const needOf = ({ status, tending, chatting = false }: PlaceableCritter): NeedKind | null => {
  return tending ?? (chatting && status === "complete" ? "social" : null);
};

/**
 * Coming to you while it waits on you comes first; then off seeing to a need
 * if it is; then working; then, once it's done, bringing you work to look
 * over if it has any, and otherwise resting. Where at work it goes depends on
 * who else is there (`critterPlaces`).
 */
const placeOf = (critter: PlaceableCritter): "desk" | "you" | "bringing" | "rest" | "need" => {
  const { status, toLookOver = false } = critter;

  if (status === "blocked") {
    return "you";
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
const meeting = { x: 3, z: 3.6, shoulder: 0.75, perRow: 5, back: 0.6 };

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

/**
 * Sunny spots on the lawn between the garden and the hills, where a critter
 * with nothing to do sits, in view behind anyone waiting on you.
 */
const restingSpots: readonly Vec2[] = [
  { x: 0.4, z: 4.4 },
  { x: -1.4, z: 3.6 },
  { x: -2.8, z: 2.4 },
  { x: -0.6, z: 5.4 },
  { x: 1.6, z: 3 },
  { x: -3.2, z: 4.6 },
  { x: -2, z: 5.8 },
  { x: -3.4, z: 6.6 },
  { x: -3.8, z: 1.4 },
  { x: 2.6, z: 1.4 },
  { x: -0.3, z: 2.9 },
  { x: -4, z: 5.6 },
];

/**
 * What a critter does at a piece used for its agent's step: the same as at
 * the yard's station for it, or pondering in an armchair.
 */
const workPose = (activity: PlaceableCritter["activity"]): Pose => {
  return stationFor(activity)?.pose ?? "ponder";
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

/** How many critters use a station at once, side by side, as `standAt` places them. */
const standsAtStation = 3;

/** How long a resting critter sits in one spot before it ambles to another, in seconds. */
export const wanderEvery = 30;

/**
 * Which round of wandering a critter is on at `nowMs`. Each critter starts
 * its rounds at its own moment, from its id, so the household doesn't all get
 * up at once; everyone reads the same real clock, so everyone sees the same.
 */
const wanderRound = (id: string, nowMs: number): number => {
  return Math.floor((nowMs / 1000 + phaseOf(id, wanderEvery)) / wanderEvery);
};

/** How many laps further along a crowded critter looks for open ground before it gives up. */
const lapsToTry = 8;

/**
 * The spot the critter in `slot` of `household` rests in on wandering round
 * `round`, out of the resting spots no furniture covers in `home`. Each
 * critter wanders between spots of its own, every `household`th one, so two
 * never sit in the same place however they wander. A household too big for
 * the lawn sits a little further along each lap, and further again where a
 * piece of furniture stands.
 */
const restingSpot = (home: FurnishedHome, slot: number, household: number, round: number): Vec2 => {
  const open = restingSpots.filter((spot) => !isTaken(home, spot));
  const spots = open.length > 0 ? open : restingSpots;
  const ownSpots = Math.max(1, Math.floor(spots.length / household));
  const index = (slot % spots.length) + (round % ownSpots) * household;
  const spot = spots[index % spots.length];
  const firstLap = Math.floor(slot / spots.length);
  const lapped = (lap: number) =>
    clampToLot(meadowLot, { x: spot.x + lap * 0.5, z: spot.z + lap * 0.5 });
  const lap =
    Array.from({ length: lapsToTry }, (_, step) => firstLap + step).find(
      (tried) => !isTaken(home, lapped(tried)),
    ) ?? firstLap;

  return lapped(lap);
};

/**
 * Where each critter in the crib goes for what it is doing at `nowMs`. It is
 * worked out from the critters' statuses, the needs they are seeing to, the
 * furniture in `home` and the real clock alone, so every player's meadow
 * agrees without anyone writing where a critter stands. Slots follow the
 * crib's order of critters, which is the same for everyone. Leave out `nowMs`
 * and resting critters stay put.
 *
 * Furniture the household has built comes first: a critter reads at a built
 * bookshelf or naps in a built bed, one to a seat, before going out to the
 * yard's station or the need's spot, or getting on at its desk. Nobody rests
 * or waits on ground a piece covers.
 *
 * A critter making a meal goes to the piece for each step of it in turn: the
 * fridge, the counter, the stove, a seat at the table and the sink, or what
 * will do instead (`stepsFor`). With no piece free for a step, it has its
 * meal at the meadow's picnic table. A critter washing goes to the shower or
 * the bath, the towel rail and the basin in turn (`takeBathSeat`), or to the
 * pond.
 */
export const critterPlaces = (
  critters: readonly PlaceableCritter[],
  nowMs = 0,
  home: FurnishedHome = unfurnished,
): PlacedCritter[] => {
  const meetings = meetingSpots(critters, home);
  const onBreak = new Map<NeedKind, number>();
  const atStation = new Map<Station, number>();
  const seated = new Set<WorldSeat>();

  /** The first free seat at a piece used for `use`, which it then takes. */
  const takeSeat = (fits: (use: FurnitureUse) => boolean): WorldSeat | null => {
    const seat = home.seats.find((free) => !seated.has(free) && free.uses.some(fits)) ?? null;

    if (seat !== null) {
      seated.add(seat);
    }

    return seat;
  };

  /** The first free seat for a step of a meal, or for what will do instead. */
  const takeKitchenSeat = ({ step }: Cooking): WorldSeat | null => {
    for (const instead of stepsFor[step]) {
      const seat = takeSeat((use) => "kitchen" in use && use.kitchen === instead);

      if (seat !== null) {
        return seat;
      }
    }

    return null;
  };

  return critters.map((critter, slot): PlacedCritter => {
    const { id, activity } = critter;
    const place = placeOf(critter);
    const tending = needOf(critter);
    const standing = { rise: 0, furnitureId: null, holding: null, step: null };

    if (place === "desk") {
      const seat =
        activity === null
          ? null
          : takeSeat((use) => "activity" in use && use.activity === activity);

      if (seat !== null) {
        return atSeat(id, "furniture", workPose(activity), seat);
      }

      const station = stationFor(activity);
      const turn = station === null ? 0 : (atStation.get(station) ?? 0);

      // A station has room for a few; anyone else gets on with it at their desk.
      if (station !== null && turn < standsAtStation) {
        atStation.set(station, turn + 1);

        return {
          id,
          place: "station",
          pose: station.pose,
          spot: standAt(station, turn),
          facing: station.standFacing,
          ...standing,
        };
      }

      return {
        id,
        place,
        pose: activity === "thinking" ? "ponder" : "desk",
        spot: deskSpot(slot),
        facing: 0,
        ...standing,
      };
    }

    if (place === "you" || place === "bringing") {
      const spot = meetings.get(id) ?? meetingSpot(0);

      return { id, place, pose: "you", spot, facing: towardYou, ...standing };
    }

    if (place === "need" && tending !== null) {
      const cooking = tending === "hunger" ? (critter.cooking ?? null) : null;
      const kitchen = cooking === null ? null : takeKitchenSeat(cooking);

      if (cooking !== null && kitchen !== null) {
        return atSeat(id, "furniture", cooking.pose, kitchen, cooking);
      }

      const bathing = tending === "hygiene" ? (critter.bathing ?? null) : null;
      const bath = bathing === null ? null : takeBathSeat(takeSeat, id, bathing);

      if (bath !== null) {
        return atSeat(id, "furniture", bath.pose, bath.seat);
      }

      const pose = bathing === null ? needSpots[tending].pose : pondPoses[bathing];
      const built = takeSeat((use) => "need" in use && use.need === tending);

      if (built !== null) {
        return atSeat(id, "furniture", pose, built);
      }

      const turn = onBreak.get(tending) ?? 0;
      const seat = needSeat(tending, turn);

      onBreak.set(tending, turn + 1);

      return { id, place, pose, spot: seat.at, facing: seat.facing, ...standing };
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
