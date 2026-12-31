import {
  type BreakKind,
  type FurnishedHome,
  seatAt,
  type Vec2,
  type Yard,
  yardOf,
} from "@punktown/crib/ground";
import { island } from "@punktown/crib/testing/sampleTown";
import type { AgentErrand } from "@punktown/models";

import { critterPlaces, type PlaceableCritter } from "./critterPlaces";

/** Where a household of three has its own things, on an island with nothing built on it. */
export const yard = yardOf(island, [], 3);

export const deskSpot = (slot: number): Vec2 => yard.desks[slot].spot;

export const letterbox = yard.stations.letterbox!;

/** Where the `turn`th critter seeing to `need` out in the meadow goes. */
export const needSpot = (
  need: BreakKind,
  turn: number,
  { breaks }: Yard = yard,
): Vec2 | undefined => {
  const spot = breaks[need];

  return spot === undefined ? undefined : seatAt(spot, turn).at;
};

/** The same household's yard, or a bigger one's, laid out round whatever furniture is out. */
export const yardAmong = (home?: FurnishedHome, household = 3): Yard =>
  yardOf(island, home?.pieces ?? [], Math.max(3, household));

/** Places critters on that island, round whatever furniture is out. */
export const placesOf = (critters: readonly PlaceableCritter[], nowMs = 0, home?: FurnishedHome) =>
  critterPlaces(critters, yardAmong(home, critters.length), nowMs, home);

export const statuses = ["working", "blocked", "complete"] as const;

export const crowdOf = (size: number, status?: (typeof statuses)[number]) => {
  return Array.from({ length: size }, (_, index) => ({
    id: `c${index}`,
    status: status ?? statuses[index % 3],
    activity: null,
    tending: null,
  }));
};

export const working = (id: string, activity: PlaceableCritter["activity"]): PlaceableCritter => {
  return { id, status: "working", activity, tending: null };
};

/** An errand to use a tool at `spot`, changed as `change` says. */
export const errandAt = (spot: Vec2, change: Partial<AgentErrand> = {}): AgentErrand => {
  return {
    tool: "Google Calendar: List events",
    yard: null,
    spot,
    facing: 0,
    seconds: 3,
    over: false,
    problem: null,
    ...change,
  };
};
