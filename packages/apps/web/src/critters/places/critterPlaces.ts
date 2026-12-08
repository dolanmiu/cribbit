import type { NeedKind } from "@cribbit/crib";
import type { AgentActivity, AgentStatus } from "@cribbit/models";

import type { Vec2 } from "../../building/geometry/vec2";
import { clampToLot, meadowLot } from "../../building/lot/lot";
import { phaseOf } from "../phaseOf";
import type { Pose } from "../walking/poses";
import { needSeat, needSpots } from "./needSpots";
import { type Station, stationFor } from "./stations";
import { deskSpot, standAt } from "./workYard";

/** Where in the meadow a critter goes for what it is doing. */
export type CritterPlace = "desk" | "station" | "you" | "rest" | "need";

/** A critter, and the spot in the meadow its status sends it to. */
export type PlacedCritter = {
  readonly id: string;
  readonly place: CritterPlace;
  /** What it does once there. */
  readonly pose: Pose;
  readonly spot: Vec2;
  /** Which way it faces there, as a turn about the vertical from facing +z. */
  readonly facing: number;
};

/**
 * A critter as placing it needs it: its agent's status and what the agent is
 * doing, and the need it is away seeing to.
 */
export type PlaceableCritter = {
  readonly id: string;
  readonly status: AgentStatus;
  readonly activity: AgentActivity | null;
  readonly tending: NeedKind | null;
};

/**
 * Coming to you while it waits on you comes first; then off seeing to a need
 * if it is; then working, or resting once it's done. Where at work it goes
 * depends on who else is there (`critterPlaces`).
 */
function placeOf({ status, tending }: PlaceableCritter): "desk" | "you" | "rest" | "need" {
  if (status === "blocked") {
    return "you";
  }

  if (tending !== null) {
    return "need";
  }

  return status === "working" ? "desk" : "rest";
}

/** Facing the camera, which looks across the meadow from the front right. */
export const towardYou = Math.PI / 4;

/**
 * Where critters waiting on someone gather: the front of the garden, nearest
 * the viewer and clear of the critter card. They line up shoulder to shoulder across the view, alternating
 * either side of the first, and a long wait forms rows behind, staggered so
 * nobody hides anyone.
 */
const meeting = { x: 3, z: 3.6, shoulder: 0.75, perRow: 5, back: 0.6 };

function meetingSpot(place: number): Vec2 {
  const inRow = place % meeting.perRow;
  const row = Math.floor(place / meeting.perRow);
  const across = Math.ceil(inRow / 2) * (inRow % 2 === 0 ? 1 : -1) + (row % 2) * 0.5;
  const step = across * meeting.shoulder;

  return clampToLot(meadowLot, {
    x: meeting.x + step - row * meeting.back,
    z: meeting.z - step - row * meeting.back,
  });
}

/**
 * Sunny spots on the lawn between the cottage and the hills, where a critter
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

/** How many critters use a station at once, side by side, as `standAt` places them. */
const standsAtStation = 3;

/** How long a resting critter sits in one spot before it ambles to another, in seconds. */
export const wanderEvery = 30;

/**
 * Which round of wandering a critter is on at `nowMs`. Each critter starts
 * its rounds at its own moment, from its id, so the household doesn't all get
 * up at once; everyone reads the same real clock, so everyone sees the same.
 */
function wanderRound(id: string, nowMs: number): number {
  return Math.floor((nowMs / 1000 + phaseOf(id, wanderEvery)) / wanderEvery);
}

/**
 * The spot the critter in `slot` of `household` rests in on wandering round
 * `round`. Each critter wanders between spots of its own, every
 * `household`th one, so two never sit in the same place however they wander.
 * A household too big for the lawn sits a little further along each lap.
 */
function restingSpot(slot: number, household: number, round: number): Vec2 {
  const ownSpots = Math.max(1, Math.floor(restingSpots.length / household));
  const index = (slot % restingSpots.length) + (round % ownSpots) * household;
  const spot = restingSpots[index % restingSpots.length];
  const lap = Math.floor(slot / restingSpots.length);

  return clampToLot(meadowLot, {
    x: spot.x + lap * 0.5,
    z: spot.z + lap * 0.5,
  });
}

/**
 * Where each critter in the crib goes for what it is doing at `nowMs`. It is
 * worked out from the critters' statuses, the needs they are seeing to and
 * the real clock alone, so every player's meadow agrees without anyone
 * writing where a critter stands. Slots follow the crib's order of critters,
 * which is the same for everyone. Leave out `nowMs` and resting critters stay
 * put.
 */
export function critterPlaces(critters: readonly PlaceableCritter[], nowMs = 0): PlacedCritter[] {
  let waiting = 0;
  const onBreak = new Map<NeedKind, number>();
  const atStation = new Map<Station, number>();

  return critters.map((critter, slot) => {
    const { id, tending, activity } = critter;
    const place = placeOf(critter);

    if (place === "desk") {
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
        };
      }

      return {
        id,
        place,
        pose: activity === "thinking" ? "ponder" : "desk",
        spot: deskSpot(slot),
        facing: 0,
      };
    }

    if (place === "you") {
      const spot = meetingSpot(waiting);

      waiting += 1;

      return { id, place, pose: "you", spot, facing: towardYou };
    }

    if (place === "need" && tending !== null) {
      const turn = onBreak.get(tending) ?? 0;
      const seat = needSeat(tending, turn);

      onBreak.set(tending, turn + 1);

      return { id, place, pose: needSpots[tending].pose, spot: seat.at, facing: seat.facing };
    }

    const round = nowMs === 0 ? 0 : wanderRound(id, nowMs);

    return {
      id,
      place,
      pose: "rest",
      spot: restingSpot(slot, critters.length, round),
      facing: towardYou + (((slot + round) % 3) - 1) * 0.35,
    };
  });
}
