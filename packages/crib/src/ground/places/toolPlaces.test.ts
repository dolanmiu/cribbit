import { describe, expect, it } from "vitest";

import type { PlacedFurniture } from "../furniture/footprint";
import { findPath } from "../navigation/findPath";
import { emptyPlan } from "../plan/buildPlan";
import { groundBlockers, meadowGrounds } from "../walking/meadowGrounds";
import { stations } from "./stations";
import { toolPlaceAt, visitorPlace } from "./toolPlaces";
import { deskSpot, outTray, taskBoard } from "./workYard";

const piece = (id: string, kind: PlacedFurniture["kind"], x: number, z = 5): PlacedFurniture => ({
  id,
  kind,
  at: { x, z },
  rotation: 0,
});

const from = { x: 0, z: 3 };

describe("toolPlaceAt", () => {
  it("goes to the nearest of the pieces that will do, so where they're put matters", () => {
    const furniture = [piece("far", "calendar", 6), piece("near", "calendar", 1)];

    expect(toolPlaceAt({ kind: "calendar" }, from, furniture, emptyPlan)).toMatchObject({
      furnitureId: "near",
      yard: null,
    });
    expect(toolPlaceAt({ furnitureId: "far" }, from, furniture, emptyPlan)).toMatchObject({
      furnitureId: "far",
    });
  });

  it("goes to the household's own piece before the yard's, and the yard's when there's none", () => {
    const shelf = piece("shelf", "bookshelf", 1);

    expect(toolPlaceAt({ kind: "bookshelf" }, from, [shelf], emptyPlan)).toMatchObject({
      furnitureId: "shelf",
      yard: null,
    });
    expect(toolPlaceAt({ kind: "bookshelf" }, from, [], emptyPlan)).toEqual({
      furnitureId: null,
      yard: "bookshelf",
      visiting: null,
      spot: stations.bookshelf.stand,
      facing: stations.bookshelf.standFacing,
    });
  });

  it("goes to the yard's own board and tray", () => {
    expect(toolPlaceAt({ yard: "task-board" }, from, [], emptyPlan)).toMatchObject({
      yard: "task-board",
      spot: taskBoard.stand,
    });
    expect(toolPlaceAt({ yard: "out-tray" }, from, [], emptyPlan)).toMatchObject({
      yard: "out-tray",
      spot: outTray.stand,
    });
  });

  it("gives each critter at a piece a stand of its own, even once its seats are taken", () => {
    const furniture = [piece("cal", "calendar", 1)];
    const seats = [0, 1].reduce<{ x: number; z: number }[]>((taken) => {
      const place = toolPlaceAt({ kind: "calendar" }, from, furniture, emptyPlan, taken);

      return typeof place === "string" ? taken : [...taken, place.spot];
    }, []);

    expect(seats).toHaveLength(2);
    expect(Math.hypot(seats[0].x - seats[1].x, seats[0].z - seats[1].z)).toBeGreaterThan(0.3);
  });

  it("says why there's nowhere to go: nothing bought, or no room to stand at it", () => {
    const blocked = [piece("cal", "calendar", 0), piece("chest", "toy-chest", 0, 5.6)];

    expect(toolPlaceAt({ kind: "whiteboard" }, from, [], emptyPlan)).toBe(
      "No whiteboard stands in the crib: the household buys one in the meadow, in Buy mode.",
    );
    expect(toolPlaceAt({ kind: "calendar" }, from, blocked, emptyPlan)).toBe(
      "Nobody can get to the calendar: the household has to leave room to stand in front of it.",
    );
  });
});

describe("visitorPlace", () => {
  it("stands beside the critter at its desk, turned towards it, on whichever side is free", () => {
    const desk = deskSpot(1);
    const first = visitorPlace("bramble", 1);
    const second = visitorPlace("bramble", 1, [first.spot]);

    expect(first).toMatchObject({ visiting: "bramble", furnitureId: null, yard: null });
    expect(first.spot.x).toBeGreaterThan(desk.x);
    expect(first.facing).toBeCloseTo(-Math.PI / 2);
    expect(second.spot.x).toBeLessThan(desk.x);
    expect(second.facing).toBeCloseTo(Math.PI / 2);
  });

  it("can be walked to at every desk in a full yard, from either side", () => {
    const household = 10;
    const blockers = groundBlockers(household);
    const spots = Array.from({ length: household }, (_, slot) => {
      const right = visitorPlace("bramble", slot);

      return [right.spot, visitorPlace("bramble", slot, [right.spot]).spot];
    }).flat();
    const unreachable = spots.filter(
      (spot) => findPath(blockers, meadowGrounds, taskBoard.stand, spot) === null,
    );

    expect(unreachable).toEqual([]);
  });
});
