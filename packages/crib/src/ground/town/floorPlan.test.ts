import { describe, expect, it } from "vitest";

import { distance } from "../geometry/vec2";
import { findPath } from "../navigation/findPath";
import { navBlockers } from "../navigation/navBlockers";
import { meadowGrounds } from "../walking/meadowGrounds";
import { housesOf } from "./areas";
import { doorwaysOf } from "./doorways";
import { drumOf } from "./drums";
import { floorPlanOf } from "./floorPlan";
import { meadowGrid } from "./grid/meadowGrid";
import type { PlotId } from "./grid/townGrid";
import { emptyTown, type Town } from "./town";
import { nearPlots, townWith } from "./town.test-utils";

const { plots } = meadowGrid;

/** The first plot with neighbours all round it, and those neighbours. */
const middle = nearPlots.find((plot) =>
  plots[plot].beside.every((next) => next !== null),
) as PlotId;
const around = plots[middle].beside as readonly PlotId[];

/** Every plot touching `plot`, at its corners as well as its sides. */
const ringOf = (plot: PlotId): PlotId[] => {
  return plots
    .filter(
      ({ id, corners }) =>
        id !== plot && corners.some((corner) => plots[plot].corners.includes(corner)),
    )
    .map(({ id }) => id);
};

/** Whether a critter can walk from out on the lawn to the middle of `plot`. */
const canReach = (town: Town, plot: PlotId): boolean => {
  const blockers = navBlockers(floorPlanOf(meadowGrid, town));

  return findPath(blockers, meadowGrounds, { x: 13, z: 9.5 }, plots[plot].middle) !== null;
};

describe("floorPlanOf", () => {
  it("has nothing standing on a bare meadow", () => {
    expect(floorPlanOf(meadowGrid, townWith({})).walls).toEqual({});
  });

  it("walls a block in on every side, and gives it one door", () => {
    const plan = floorPlanOf(meadowGrid, townWith({ [middle]: 1 }));

    expect(Object.keys(plan.walls)).toHaveLength(4);
    expect(Object.values(plan.openings).map(({ kind }) => kind)).toEqual(["door"]);
  });

  it("opens touching blocks of one paint into one room, and walls off another paint", () => {
    const together = floorPlanOf(meadowGrid, townWith({ [middle]: 1, [around[0]]: 1 }));
    const apart = floorPlanOf(
      meadowGrid,
      townWith({ [middle]: ["house teal"], [around[0]]: ["house poppy"] }),
    );

    expect(Object.keys(together.walls)).toHaveLength(6);
    expect(Object.keys(together.openings)).toHaveLength(1);
    expect(Object.keys(apart.walls)).toHaveLength(7);
    expect(Object.keys(apart.openings)).toHaveLength(2);
  });

  it("leaves the ground open under a house held up on arches", () => {
    const blocks = { [`${middle}:1`]: "house teal" } as const;

    expect(floorPlanOf(meadowGrid, { ...emptyTown, blocks }).walls).toEqual({});
  });
});

describe("floorPlanOf a tower", () => {
  it("walls it round, whatever stands beside it, with one door", () => {
    const plan = floorPlanOf(
      meadowGrid,
      townWith({ [middle]: ["tower teal"], [around[0]]: ["tower teal"] }),
    );
    const { radius } = drumOf(meadowGrid, townWith({ [middle]: ["tower teal"] }), middle, 0);

    expect(Object.keys(plan.walls)).toHaveLength(8);
    expect(Object.keys(plan.openings)).toHaveLength(2);

    for (const side of [0, 1, 2, 3]) {
      for (const at of plan.walls[`drum ${middle}:${side}`].path) {
        expect(distance(at, plots[middle].middle)).toBeCloseTo(radius);
      }
    }
  });
});

describe("doorwaysOf", () => {
  it("puts the door where a path comes up to the house", () => {
    for (const [side, paved] of around.entries()) {
      expect(doorwaysOf(meadowGrid, townWith({ [middle]: 1 }, [paved]))).toEqual([
        { plot: middle, side },
      ]);
    }
  });

  it("gives a house one door for each path that reaches it", () => {
    const doors = doorwaysOf(meadowGrid, townWith({ [middle]: 1 }, [around[0], around[2]]));

    expect(doors.map(({ side }) => side).sort()).toEqual([0, 2]);
  });

  it("lets critters into a house shut in by others", () => {
    const ring = Object.fromEntries(ringOf(middle).map((plot) => [plot, ["house poppy"] as const]));
    const town = townWith({ ...ring, [middle]: 1 });

    expect(housesOf(meadowGrid, town)).toHaveLength(2);
    expect(canReach(town, middle)).toBe(true);
  });

  it("opens a tower built against a house through both their walls", () => {
    const town = townWith({
      ...Object.fromEntries(ringOf(middle).map((plot) => [plot, 1])),
      [middle]: ["tower poppy"],
    });

    expect(canReach(town, middle)).toBe(true);
  });

  it("steps out on to land rather than into the sea, where there's any to step out on", () => {
    for (const [side, shore] of around.entries()) {
      expect(doorwaysOf(meadowGrid, townWith({ [middle]: 1 }, [], [middle, shore]))).toEqual([
        { plot: middle, side },
      ]);
    }
  });

  it("lets critters swim to a house standing in the sea", () => {
    expect(canReach(townWith({ [middle]: 1 }, [], []), middle)).toBe(true);
  });

  it("lets critters into a yard shut in by houses", () => {
    const town = townWith(Object.fromEntries(ringOf(middle).map((plot) => [plot, 2])));

    expect(canReach(town, middle)).toBe(true);
  });

  describe("in a crowded town", () => {
    const paints = ["house teal", "tower poppy", "castle cream"] as const;
    const town = townWith(
      Object.fromEntries(nearPlots.map((plot) => [plot, [paints[(plot * 7) % 3]]])),
    );
    const blockers = navBlockers(floorPlanOf(meadowGrid, town));
    // Looking for a way across a whole town takes a while, so every twelfth house speaks for the rest.
    const chosen = housesOf(meadowGrid, town).filter((_, nth) => nth % 12 === 0);

    // One house to a test, as a slow computer can't look for them all in the time one has.
    it.each(chosen.map(({ plots: [first] }) => first))(
      "leaves the house on plot %i a way in",
      (plot) => {
        expect(
          findPath(blockers, meadowGrounds, { x: 3, z: -1 }, plots[plot].middle),
        ).not.toBeNull();
      },
    );
  });
});
