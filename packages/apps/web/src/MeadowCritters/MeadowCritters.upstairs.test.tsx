import ReactThreeTestRenderer from "@react-three/test-renderer";
import { cloneElement } from "react";
import { describe, expect, it } from "vitest";

import {
  type Flight,
  furnishedHome,
  meadowGrid,
  type PlacedFurniture,
  stairsOf,
  storeyHeight,
  yardOf,
} from "@punktown/crib/ground";
import { island, nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { named } from "../sceneQueries.test-utils";
import { floorsInView } from "../TownHouses/floorsInView";
import { errandIn, household, meadowOf, meadowOn, pip } from "./MeadowCritters.test-utils";

/** Somewhere near the front, so the yard's things keep out of its way. */
const plot = nearPlots[20];
const { middle } = meadowGrid.plots[plot];
const home = { ...island, town: townWith({ [plot]: 2 }) };

/** A calendar on the first floor, wherever there's room to stand at it. */
const calendar = Array.from({ length: 81 }, (_, index): PlacedFurniture => ({
  id: "f1",
  kind: "calendar",
  at: { x: middle.x + ((index % 9) - 4) * 0.12, z: middle.z + (Math.floor(index / 9) - 4) * 0.12 },
  rotation: 0,
  storey: 1,
})).find((piece) => furnishedHome([piece], home).seats.length > 0)!;

const furniture = [calendar];
const [seat] = furnishedHome(furniture, home).seats;
/** The floor the house is open at, and how far that one has come out if it's still on its way. */
const opened = { floor: null as number | null, level: null as number | null };
const inView = floorsInView(home, {
  openingOf: () => (opened.floor === null ? null : { floor: opened.floor, capped: false }),
  levelOf: () => opened.level ?? opened.floor,
});
const lived = { built: home, furniture, inView, yard: yardOf(home, furniture, household.length) };

type Drawn = { position: { x: number; y: number; z: number }; visible: boolean };

const createLived = async () => {
  const renderer = await ReactThreeTestRenderer.create(cloneElement(meadowOf("working"), lived));
  const drawn = (name: string) => renderer.scene.find(named(name)).instance as unknown as Drawn;

  return {
    renderer,
    pipIs: () => drawn(`critter ${pip?.id}`),
    calendarIs: () => drawn("furniture f1"),
  };
};

const errand = {
  ...errandIn("bookshelf", 6),
  yard: null,
  spot: { x: seat.at.x, z: seat.at.z },
  storey: 1,
  facing: seat.facing,
};

describe("MeadowCritters, upstairs", () => {
  it("walks a critter up the stairs to a piece on the floor above, a step at a time", async () => {
    opened.floor = 1;

    const { renderer, pipIs } = await createLived();
    const ups: number[] = [];

    await renderer.update(cloneElement(meadowOn(errand, "f1", furniture), lived));

    for (let frame = 0; frame < 80; frame += 1) {
      await renderer.advanceFrames(1, 0.1);
      ups.push(pipIs().position.y);
    }

    const [flight]: readonly Flight[] = stairsOf(home, furniture).flights;

    expect(flight.storey).toBe(0);
    // It's never lifted straight up: there are places on the way with it between the floors.
    expect(ups.filter((y) => y > 0.2 && y < storeyHeight - 0.2).length).toBeGreaterThan(2);
    expect(Math.max(...ups)).toBeLessThan(storeyHeight + 0.2);
    expect(pipIs().position.x).toBeCloseTo(seat.at.x, 1);
    expect(pipIs().position.z).toBeCloseTo(seat.at.z, 1);
    expect(pipIs().position.y).toBeCloseTo(storeyHeight, 1);
  });

  it("never loses sight of a critter that's up the stairs before its floor is out, though a piece waits", async () => {
    Object.assign(opened, { floor: 1, level: 0.4 });

    const { renderer, pipIs, calendarIs } = await createLived();
    const seen: boolean[] = [];

    await renderer.update(cloneElement(meadowOn(errand, "f1", furniture), lived));

    for (let frame = 0; frame < 80; frame += 1) {
      await renderer.advanceFrames(1, 0.1);
      seen.push(pipIs().visible);
    }

    expect(pipIs().position.y).toBeCloseTo(storeyHeight, 1);
    expect(seen).not.toContain(false);
    expect(calendarIs().visible).toBe(false);

    opened.level = null;
    await renderer.advanceFrames(1, 0.1);
    expect(calendarIs().visible).toBe(true);
  });

  it("stands a piece on its floor, and leaves it out while that floor's cut away", async () => {
    const { renderer, calendarIs } = await createLived();

    for (const [floor, isThere] of [
      [1, true],
      [0, false],
      [null, false],
    ] as const) {
      opened.floor = floor;
      await renderer.advanceFrames(1, 0.1);
      expect(calendarIs().visible, `open at ${floor}`).toBe(isThere);
    }

    expect(calendarIs().position.y).toBeCloseTo(storeyHeight, 1);
  });
});
