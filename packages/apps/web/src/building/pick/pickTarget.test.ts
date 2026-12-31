import { describe, expect, it } from "vitest";

import { bareHome, emptyPlan, type HomePlan, meadowGrid } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { landStorey } from "../../town/land/raiseLand";
import { facing, over } from "../buildFixtures.test-utils";
import { built, p } from "../planFixtures.test-utils";
import { nextTo, pickTarget } from "./pickTarget";

const [first, second] = nearPlots;

const homeWith = (...town: Parameters<typeof townWith>): HomePlan => ({
  town: townWith(...town),
  drawn: emptyPlan,
});

const targetOf = (...pick: Parameters<typeof pickTarget>) => pickTarget(...pick)?.target ?? null;

describe("pickTarget", () => {
  it("finds the sea where there's nothing, and nothing off the edge of the meadow", () => {
    expect(targetOf(bareHome, over(first))).toEqual({ kind: "sea", plot: first });
    expect(
      targetOf(bareHome, { from: { x: 60, y: 30, z: 0 }, way: { x: 0, y: -1, z: 0 } }),
    ).toBeNull();
  });

  it("finds land and piers, and says which side of the shore is pointed at", () => {
    const home = homeWith({}, [second], [first]);

    expect(targetOf(home, over(first))).toEqual({
      kind: "ground",
      plot: first,
      side: null,
      paved: false,
    });
    expect(targetOf(home, over(second))).toMatchObject({ plot: second, side: null, paved: true });

    const shore = meadowGrid.plots[first].beside.findIndex((next) => next !== second);

    expect(targetOf(home, facing(first, shore, landStorey))).toMatchObject({
      kind: "ground",
      plot: first,
      side: shore,
    });
  });

  it("finds the block nearest the eye, by its roof or by the wall it's seen from", () => {
    const home = homeWith({ [first]: 3 });
    const block = { plot: first, storey: 2 };

    expect(targetOf(home, over(first))).toEqual({ kind: "block", block, side: null });

    for (const side of [0, 1, 2, 3]) {
      expect(targetOf(home, facing(first, side, 1))).toEqual({
        kind: "block",
        block: { plot: first, storey: 1 },
        side,
      });
    }
  });

  it("goes by the wall of a round tower, not by the square plot it's on", () => {
    const { corners, middle } = meadowGrid.plots[first];
    const corner = meadowGrid.points[corners[0]];
    const inTheCorner = {
      from: { x: corner.x * 0.94 + middle.x * 0.06, y: 30, z: corner.z * 0.94 + middle.z * 0.06 },
      way: { x: 0, y: -1, z: 0 },
    };

    expect(targetOf(homeWith({ [first]: ["castle stone"] }), inTheCorner)?.kind).toBe("block");
    expect(targetOf(homeWith({ [first]: ["keep stone"] }), inTheCorner)?.kind).toBe("ground");
    expect(targetOf(homeWith({ [first]: ["keep stone"] }), facing(first, 2, 0))).toMatchObject({
      kind: "block",
      side: 2,
    });
  });

  it("finds a wall drawn by hand, from before building was by the block", () => {
    const { x, z } = meadowGrid.plots[first].middle;
    const drawn = built([p(x - 1, z), p(x + 1, z)]);

    expect(targetOf({ ...homeWith({}), drawn }, over(first))).toEqual({
      kind: "wall",
      wall: Object.keys(drawn.walls)[0],
    });
  });
});

describe("nextTo", () => {
  it("goes up from the top of anything: land from the sea, a house on land, a storey on a house", () => {
    expect(nextTo({ kind: "sea", plot: first })).toEqual({ plot: first, storey: landStorey });
    expect(nextTo({ kind: "ground", plot: first, side: null, paved: false })).toEqual({
      plot: first,
      storey: 0,
    });
    expect(nextTo({ kind: "block", block: { plot: first, storey: 1 }, side: null })).toEqual({
      plot: first,
      storey: 2,
    });
  });

  it("goes next door from a side, on the same storey, and nowhere off the edge", () => {
    const { beside } = meadowGrid.plots[first];
    const edge = meadowGrid.plots.find((plot) => plot.beside.includes(null));
    const outward = edge?.beside.indexOf(null) as 0;

    expect(nextTo({ kind: "block", block: { plot: first, storey: 3 }, side: 1 })).toEqual({
      plot: beside[1],
      storey: 3,
    });
    expect(nextTo({ kind: "ground", plot: edge?.id ?? 0, side: outward, paved: false })).toBeNull();
    expect(nextTo({ kind: "wall", wall: "w1" })).toBeNull();
  });
});
