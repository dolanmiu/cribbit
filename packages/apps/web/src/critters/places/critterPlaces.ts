import type { AgentStatus } from "@cribbit/models";

import type { Vec2 } from "../../building/geometry/vec2";
import { clampToLot, meadowLot } from "../../building/lot/lot";

/** Where in the meadow a critter goes for what it is doing. */
export type CritterPlace = "desk" | "you" | "rest";

/** A critter, and the spot in the meadow its status sends it to. */
export type PlacedCritter = {
  readonly id: string;
  readonly place: CritterPlace;
  readonly spot: Vec2;
  /** Which way it faces there, as a turn about the vertical from facing +z. */
  readonly facing: number;
};

/** Working at its desk, coming to you while it waits on you, resting once it's done. */
const placeOf: Readonly<Record<AgentStatus, CritterPlace>> = {
  working: "desk",
  blocked: "you",
  complete: "rest",
};

/** Facing the camera, which looks across the meadow from the front right. */
const towardYou = Math.PI / 4;

/**
 * The work yard beside the cottage, between its garden path and the pond. It
 * lies off the lot, so building never runs a wall through a desk. Desks stand
 * in rows across it, and a big household doubles up beside them.
 */
const yard = { left: 0.6, front: -0.9, across: 1.3, deep: 1.5, perRow: 5, rows: 2, lap: 0.45 };

/** How far in front of a critter its desk stands, along +z, which it faces. */
export const deskReach = 0.6;

/** The size of a desk's top, which is all the ground it takes up. */
export const deskSize = { width: 0.92, depth: 0.48 } as const;

/** Where the critter in `slot` stands at its own desk in the work yard. */
export function deskSpot(slot: number): Vec2 {
  const column = slot % yard.perRow;
  const row = Math.floor(slot / yard.perRow) % yard.rows;
  const lap = Math.floor(slot / (yard.perRow * yard.rows));

  return { x: yard.left + column * yard.across + lap * yard.lap, z: yard.front - row * yard.deep };
}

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
];

function restingSpot(slot: number): Vec2 {
  const spot = restingSpots[slot % restingSpots.length];
  const round = Math.floor(slot / restingSpots.length);

  return clampToLot(meadowLot, { x: spot.x + round * 0.5, z: spot.z + round * 0.5 });
}

/**
 * Where each critter in the crib goes for what it is doing. It is worked out
 * from the critters' statuses alone, so every player's meadow agrees without
 * anyone writing where a critter stands. Slots follow the crib's order of
 * critters, which is the same for everyone.
 */
export function critterPlaces(
  critters: readonly { readonly id: string; readonly status: AgentStatus }[],
): PlacedCritter[] {
  let waiting = 0;

  return critters.map(({ id, status }, slot) => {
    const place = placeOf[status];

    if (place === "desk") {
      return { id, place, spot: deskSpot(slot), facing: 0 };
    }

    if (place === "you") {
      const spot = meetingSpot(waiting);

      waiting += 1;

      return { id, place, spot, facing: towardYou };
    }

    return { id, place, spot: restingSpot(slot), facing: towardYou + ((slot % 3) - 1) * 0.35 };
  });
}
