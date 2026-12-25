import { describe, expect, it } from "vitest";

import { navBlockers } from "../navigation/navBlockers";
import { isStepBlocked } from "../navigation/navNeighbours";
import { yardOf } from "../places/yard";
import { emptyPlan } from "../plan/buildPlan";
import { meadowGrid } from "../town/grid/meadowGrid";
import type { PlotId } from "../town/grid/townGrid";
import { type HomePlan, standingPlan } from "../town/homePlan";
import { onStorey, type Spot, storeyHeight, storeyOf } from "../town/storeys";
import { nearPlots, townWith } from "../town/town.test-utils";
import { cribFloors } from "./meadowGrounds";
import { strideAt, walkSpeed, wayLength } from "./walking";
import { wayBetween } from "./wayBetween";

const { plots } = meadowGrid;
const [plot] = nearPlots;
const beside = plots[plot].beside.find((next) => next !== null) as PlotId;

/** Two houses side by side, of three storeys each. */
const row: HomePlan = {
  town: townWith({
    [plot]: ["house teal", "house teal", "house teal"],
    [beside]: ["house poppy", "house poppy", "house poppy"],
  }),
  drawn: emptyPlan,
};
const floors = cribFloors(row, [], yardOf(row, [], 2));
const lawn = { x: 6, z: 11 };

/** The top of the stairs to a plot's floor on `storey`, where there's sure to be room to stand. */
const landing = (on: PlotId, storey: number): Spot => {
  const way = wayBetween(floors, lawn, { ...plots[on].middle, storey });

  return way.find((at) => storeyOf(at) === storey) ?? lawn;
};

/** Every storey a way goes by, each said once as it's come to. */
const storeysOf = (way: readonly Spot[]): number[] =>
  way.map(storeyOf).filter((storey, index, all) => storey !== all[index - 1]);

const goesThroughWalls = (way: readonly Spot[]): boolean =>
  way.slice(1).some((to, index) => {
    const from = way[index];

    return (
      storeyOf(from) === storeyOf(to) &&
      isStepBlocked(navBlockers(standingPlan(row, storeyOf(to))), from, to)
    );
  });

describe("wayBetween", () => {
  it("goes in at the door and up every flight there is to get there", () => {
    const way = wayBetween(floors, lawn, landing(plot, 2));

    expect(storeysOf(way)).toEqual([0, 1, 2]);
    expect(goesThroughWalls(way)).toBe(false);
    expect(way[0]).toEqual(lawn);
    expect(way[way.length - 1]).toEqual(landing(plot, 2));
  });

  it("goes down and up again to the floor of the house next door", () => {
    const way = wayBetween(floors, landing(plot, 1), landing(beside, 1));

    expect(storeysOf(way)).toEqual([1, 0, 1]);
    expect(goesThroughWalls(way)).toBe(false);
  });

  it("only goes as far down as the floor both are up from", () => {
    expect(storeysOf(wayBetween(floors, landing(plot, 2), landing(plot, 1)))).toEqual([2, 1]);
  });

  it("goes on up from part of the way, or turns round there", () => {
    const flight = floors.stairs.upTo(landing(plot, 1));
    const up = wayBetween(floors, lawn, landing(plot, 1));
    const long = wayLength(up);
    // Halfway up, somewhere along the climb itself.
    const climbing = Array.from({ length: 200 }, (_, step) =>
      strideAt(up, (long * step) / 200 / walkSpeed),
    ).find(({ at }) => storeyOf(at) > 0.4 && storeyOf(at) < 0.6);
    const at = climbing?.at ?? lawn;

    expect(flight).not.toBeNull();
    expect(storeyOf(at) % 1).toBeGreaterThan(0);
    expect(storeysOf(wayBetween(floors, at, landing(plot, 2)))).toEqual([storeyOf(at), 1, 2]);
    expect(storeysOf(wayBetween(floors, at, lawn))).toEqual([storeyOf(at), 0]);
  });

  it("takes as long as the climb does, not just the ground it covers", () => {
    const flight = floors.stairs.upTo(landing(plot, 1));

    expect(flight).not.toBeNull();

    if (flight !== null) {
      const foot = onStorey(flight.foot, 0);

      expect(wayLength(wayBetween(floors, foot, landing(plot, 1)))).toBeCloseTo(
        Math.hypot(flight.run, storeyHeight),
      );
    }
  });

  it("goes straight to a floor with no stairs to it, rather than nowhere", () => {
    const nowhere = { ...plots[nearPlots[40]].middle, storey: 3 };

    expect(wayBetween(floors, lawn, nowhere)).toEqual([lawn, nowhere]);
  });
});
