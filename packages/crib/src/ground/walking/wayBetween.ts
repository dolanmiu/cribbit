import { closestOnPath } from "../geometry/polyline";
import { findPath } from "../navigation/findPath";
import { type Flight, wayOver } from "../stairs/flight";
import type { Stairs } from "../stairs/stairs";
import { onStorey, type Spot, storeyOf } from "../town/storeys";
import { meadowGrounds, type WalkedFloors } from "./meadowGrounds";

/** The flights from a spot down to the ground, the nearest first, or `null` where no stairs come to its floor. */
const flightsDown = (stairs: Stairs, spot: Spot): Flight[] | null => {
  const down: Flight[] = [];

  for (let at = spot; storeyOf(at) > 0;) {
    const flight = stairs.upTo(at);

    if (flight === null) {
      return null;
    }

    down.push(flight);
    at = onStorey(flight.foot, flight.storey);
  }

  return down;
};

/** How far from the middle of the steps somebody can be and still be on them. */
const onSteps = 0.3;

/** The flight somebody part of the way from one storey to the next is on. */
const flightUnder = ({ flights }: Stairs, spot: Spot): Flight | undefined => {
  return flights.find(
    (flight) =>
      flight.storey === Math.floor(storeyOf(spot)) &&
      closestOnPath(wayOver(flight, 0, 1), spot).distance < onSteps,
  );
};

/** The way over one floor, or straight there where walls shut it away. */
const across = ({ blockers }: WalkedFloors, from: Spot, to: Spot): Spot[] => {
  const storey = storeyOf(to);
  const way = findPath(blockers[storey] ?? [], meadowGrounds, from, to);

  return way === null ? [from, to] : way.map((at) => onStorey(at, storey));
};

/**
 * The way from one spot to another, on foot over each floor and by the stairs
 * between them. There's only the one flight up to any room, so the way is down
 * from one spot and up to the other, as far as the first room both come to.
 * Somebody on the stairs already goes on up if that's their way, or else turns
 * round. To or from a floor with no stairs, they go straight.
 */
export const wayBetween = (floors: WalkedFloors, from: Spot, to: Spot): Spot[] => {
  const { stairs } = floors;
  const up = flightsDown(stairs, to);

  if (up === null) {
    return [from, to];
  }

  const climbed = storeyOf(from) % 1;

  if (climbed > 0) {
    const flight = flightUnder(stairs, from);

    if (flight === undefined) {
      return [from, to];
    }

    const steps = wayOver(flight, climbed, up.includes(flight) ? 1 : 0);

    return [from, ...steps.slice(1), ...wayBetween(floors, steps[steps.length - 1], to).slice(1)];
  }

  const down = flightsDown(stairs, from);

  if (down === null) {
    return [from, to];
  }

  const flights = [
    ...down.filter((flight) => !up.includes(flight)).map((flight) => wayOver(flight, 1, 0)),
    ...up
      .filter((flight) => !down.includes(flight))
      .reverse()
      .map((flight) => wayOver(flight, 0, 1)),
  ];
  const way = [from];

  for (const steps of flights) {
    way.push(...across(floors, way[way.length - 1], steps[0]).slice(1), ...steps.slice(1));
  }

  return [...way, ...across(floors, way[way.length - 1], to).slice(1)];
};
