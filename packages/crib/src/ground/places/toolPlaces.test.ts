import { describe, expect, it } from "vitest";

import type { PlacedFurniture } from "../furniture/footprint";
import { findPath } from "../navigation/findPath";
import { bareHome, type HomePlan, standingPlan } from "../town/homePlan";
import { island } from "../town/town.test-utils";
import { cribBlockers, meadowGrounds } from "../walking/meadowGrounds";
import { type ToolGround, toolPlaceAt, visitorPlace } from "./toolPlaces";
import { yardOf } from "./yard";

const piece = (id: string, kind: PlacedFurniture["kind"], x: number, z = 5): PlacedFurniture => ({
  id,
  kind,
  at: { x, z },
  rotation: 0,
});

const from = { x: 0, z: 3 };

/** What there is to find a tool's place among, for the first of three critters. */
const ground = (furniture: PlacedFurniture[] = [], home: HomePlan = island): ToolGround => {
  const yard = yardOf(home, furniture, 3);

  return { plan: standingPlan(home), furniture, yard, desk: yard.desks[0] };
};

const { yard } = ground();

describe("toolPlaceAt", () => {
  it("goes to the nearest of the pieces that will do, so where they're put matters", () => {
    const furniture = [piece("far", "calendar", 6), piece("near", "calendar", 1)];

    expect(toolPlaceAt({ kind: "calendar" }, from, ground(furniture))).toMatchObject({
      furnitureId: "near",
      yard: null,
    });
    expect(toolPlaceAt({ furnitureId: "far" }, from, ground(furniture))).toMatchObject({
      furnitureId: "far",
    });
  });

  it("goes to the household's own piece before the yard's, and the yard's when there's none", () => {
    const shelf = piece("shelf", "bookshelf", 1);

    expect(toolPlaceAt({ kind: "bookshelf" }, from, ground([shelf]))).toMatchObject({
      furnitureId: "shelf",
      yard: null,
    });
    expect(toolPlaceAt({ kind: "bookshelf" }, from, ground())).toEqual({
      furnitureId: null,
      yard: "bookshelf",
      visiting: null,
      spot: yard.stations.bookshelf?.stand,
      facing: yard.stations.bookshelf?.standFacing,
    });
  });

  it("goes to the yard's own board and tray", () => {
    expect(toolPlaceAt({ yard: "task-board" }, from, ground())).toMatchObject({
      yard: "task-board",
      spot: yard.taskBoard?.stand,
    });
    expect(toolPlaceAt({ yard: "out-tray" }, from, ground())).toMatchObject({
      yard: "out-tray",
      spot: yard.outTray?.stand,
    });
  });

  it("uses what isn't out yet from its own desk, as before there's any land", () => {
    const atSea = ground([], bareHome);

    expect(toolPlaceAt({ yard: "task-board" }, from, atSea)).toMatchObject({
      yard: "task-board",
      spot: atSea.desk.spot,
    });
  });

  it("gives each critter at a piece a stand of its own, even once its seats are taken", () => {
    const furniture = [piece("cal", "calendar", 1)];
    const seats = [0, 1].reduce<{ x: number; z: number }[]>((taken) => {
      const place = toolPlaceAt({ kind: "calendar" }, from, ground(furniture), taken);

      return typeof place === "string" ? taken : [...taken, place.spot];
    }, []);

    expect(seats).toHaveLength(2);
    expect(Math.hypot(seats[0].x - seats[1].x, seats[0].z - seats[1].z)).toBeGreaterThan(0.2);
  });

  it("says why there's nowhere to go: nothing bought, or no room to stand at it", () => {
    const blocked = [piece("cal", "calendar", 0), piece("chest", "toy-chest", 0, 5.36)];

    expect(toolPlaceAt({ kind: "whiteboard" }, from, ground())).toBe(
      "No whiteboard stands in the crib: the household buys one in the meadow, in Buy mode.",
    );
    expect(toolPlaceAt({ kind: "calendar" }, from, ground(blocked))).toBe(
      "Nobody can get to the calendar: the household has to leave room to stand in front of it.",
    );
  });
});

describe("visitorPlace", () => {
  it("stands beside the critter at its desk, turned towards it, on whichever side is free", () => {
    const [, desk] = yard.desks;
    const first = visitorPlace("bramble", desk);
    const second = visitorPlace("bramble", desk, [first.spot]);

    expect(first).toMatchObject({ visiting: "bramble", furnitureId: null, yard: null });
    expect(first.spot.x).toBeGreaterThan(desk.spot.x);
    expect(first.facing).toBeCloseTo(-Math.PI / 2);
    expect(second.spot.x).toBeLessThan(desk.spot.x);
    expect(second.facing).toBeCloseTo(Math.PI / 2);
  });

  it("can be walked to at every desk of a big household, from one side or the other", () => {
    const { desks, ...rest } = yardOf(island, [], 10);
    const blockers = cribBlockers(island, [], { desks, ...rest });
    const isReachable = (spot: { x: number; z: number }) =>
      findPath(blockers, meadowGrounds, rest.meeting[0], spot) !== null;
    const unreachable = desks.filter((desk) => {
      const right = visitorPlace("bramble", desk).spot;
      const left = visitorPlace("bramble", desk, [right]).spot;

      return !isReachable(desk.spot) || (!isReachable(right) && !isReachable(left));
    });

    expect(unreachable).toEqual([]);
  });
});
