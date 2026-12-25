import { furnitureSpecs } from "../../furniture/catalogue";
import type { Footprint, PlacedFurniture } from "../furniture/footprint";
import { footprintOf } from "../furniture/footprint";
import { cross, sub, type Vec2 } from "../geometry/vec2";
import type { NavBlocker } from "../navigation/navBlockers";
import { storeyOf } from "../town/storeys";
import { type Flight, flightWidth, onFlight, sharesOf, wellFrom } from "./flight";

/** A patch of floor with straight sides and no dents, its corners in order round it. */
export type Patch = readonly Vec2[];

/** How far before a flight's foot, and past its head, is kept clear to stand and turn in. */
const landing = 0.27;

/** How far out into the room from its steps is kept clear at either end, for getting on and off. */
const wayOff = 0.38;

/** How much of either end of a flight can be got on or off from the side. */
const fromSide = 0.2;

/** Places from one distance along a flight to another. */
const placesOf = (flight: Flight, from: number, to: number): number[] => {
  return sharesOf(flight, from / flight.run, to / flight.run).map((share) => share * flight.run);
};

/** Part of a flight's length, and of the floor beside it, as patches. */
const patches = (flight: Flight, from: number, to: number, reach: number): Patch[] => {
  const places = placesOf(flight, from, to);

  return places
    .slice(1)
    .map((next, index) => [
      onFlight(flight, places[index], -flightWidth / 2),
      onFlight(flight, next, -flightWidth / 2),
      onFlight(flight, next, reach),
      onFlight(flight, places[index], reach),
    ]);
};

/** The floor a flight stands on. */
const stepsOf = (flight: Flight): Patch[] => patches(flight, 0, flight.run, flightWidth / 2);

/** The floor above a flight that's open over it, for whoever's climbing to come up through. */
export const wellOf = (flight: Flight): Patch[] =>
  patches(flight, flight.run * wellFrom, flight.run, flightWidth / 2);

const atFoot = (flight: Flight): Patch[] =>
  patches(flight, -landing, fromSide, flightWidth / 2 + wayOff);

const atHead = (flight: Flight): Patch[] =>
  patches(flight, flight.run - fromSide, flight.run + landing, flightWidth / 2 + wayOff);

/** Whether two patches share any floor: they don't if a line along a side of one has all the other beyond it. */
const meet = (a: Patch, b: Patch): boolean => {
  const partedBy = (own: Patch, other: Patch): boolean => {
    const turns = Math.sign(cross(sub(own[1], own[0]), sub(own[2], own[1])));

    return own.some((from, index) => {
      const side = sub(own[(index + 1) % own.length], from);

      return other.every((corner) => turns * cross(side, sub(corner, from)) <= 1e-6);
    });
  };

  return !partedBy(a, b) && !partedBy(b, a);
};

const anyMeet = (some: readonly Patch[], others: readonly Patch[]): boolean => {
  return some.some((one) => others.some((other) => meet(one, other)));
};

const patchOf = ({ minX, maxX, minZ, maxZ }: Footprint): Patch => [
  { x: minX, z: minZ },
  { x: maxX, z: minZ },
  { x: maxX, z: maxZ },
  { x: minX, z: maxZ },
];

/**
 * Whether a piece is where a flight goes: under its steps or in the way of
 * its foot on the floor it goes up from, or over its well or in the way of its
 * head on the floor above. What's only walked over can lie at either end.
 */
export const isOnFlight = (flight: Flight, piece: Omit<PlacedFurniture, "id">): boolean => {
  const covers = [patchOf(footprintOf(piece))];
  const walkedOver = furnitureSpecs[piece.kind].blocks === "nothing";
  const storey = storeyOf(piece);

  if (storey === flight.storey) {
    return anyMeet(covers, walkedOver ? stepsOf(flight) : [...stepsOf(flight), ...atFoot(flight)]);
  }

  return (
    storey === flight.storey + 1 &&
    anyMeet(covers, walkedOver ? wellOf(flight) : [...wellOf(flight), ...atHead(flight)])
  );
};

/** Whether two flights go up in the very same place, one over the other, as they do in a tall tower. */
export const isOver = (flight: Flight, below: Flight): boolean => {
  const close = (gone: number) => {
    const [own, other] = [onFlight(flight, gone * flight.run), onFlight(below, gone * below.run)];

    return Math.hypot(own.x - other.x, own.z - other.z) < 0.02;
  };

  return flight.storey === below.storey + 1 && close(0) && close(0.5) && close(1);
};

/** Whether two flights would be in each other's way on a floor they both come to. */
export const isInWay = (flight: Flight, other: Flight): boolean => {
  if (flight.storey === other.storey) {
    return (
      anyMeet([...stepsOf(flight), ...atFoot(flight)], stepsOf(other)) ||
      anyMeet(stepsOf(flight), atFoot(other)) ||
      anyMeet([...wellOf(flight), ...atHead(flight)], wellOf(other)) ||
      anyMeet(wellOf(flight), atHead(other))
    );
  }

  if (flight.storey === other.storey + 1) {
    return (
      !isOver(flight, other) &&
      (anyMeet(stepsOf(flight), [...wellOf(other), ...atHead(other)]) ||
        anyMeet(atFoot(flight), wellOf(other)))
    );
  }

  return other.storey === flight.storey + 1 && isInWay(other, flight);
};

/** How much further out than its steps a critter keeps from the side of a flight. */
const besideSteps = 0.1;

/** How near its head a flight is high enough to walk under, and how near it its well can be crossed. */
const [overhead, steppedOff] = [0.3, 0.2];

/** Everything round part of a flight, as walls nobody can cross. */
const roundPart = (flight: Flight, from: number, to: number): NavBlocker[] => {
  const reach = flightWidth / 2 + besideSteps;
  const places = placesOf(flight, from, to);
  const outline = [
    ...places.map((gone) => onFlight(flight, gone, reach)),
    ...places.map((gone) => onFlight(flight, gone, -reach)).reverse(),
  ];

  return outline.map((at, index) => ({ from: at, to: outline[(index + 1) % outline.length] }));
};

/**
 * What critters walk round on `storey` for the flights that come to it: the
 * steps of one going up, as far as there's no room under them, and the well of
 * one coming up from below. Both leave its ends open, to get on and off.
 */
export const flightBlockers = (flights: readonly Flight[], storey: number): NavBlocker[] => {
  return flights.flatMap((flight) => {
    const { run } = flight;

    if (flight.storey === storey) {
      return roundPart(flight, run * wellFrom, Math.max(run - overhead, run * 0.6));
    }

    return flight.storey + 1 === storey ? roundPart(flight, run * wellFrom, run - steppedOff) : [];
  });
};
