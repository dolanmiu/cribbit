import { describe, expect, it } from "vitest";

import { bareHome, emptyPlan, type HomePlan } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { contentsOf } from "./buildFixtures.test-utils";
import { actOnHome, type HomeAction } from "./homeAction";
import { built, p, square } from "./planFixtures.test-utils";

const [first, second, third] = nearPlots;

const homeWith = (...town: Parameters<typeof townWith>): HomePlan => ({
  town: townWith(...town),
  drawn: emptyPlan,
});

const build = (plot: number, storey = 0): HomeAction => ({
  type: "build",
  blocks: [{ plot, storey }],
  shape: "house",
  paint: "teal",
});

const clear = (parts: Partial<Extract<HomeAction, { type: "clear" }>>): HomeAction => ({
  type: "clear",
  land: [],
  blocks: [],
  paths: [],
  walls: [],
  ...parts,
});

describe("actOnHome", () => {
  it("raises land from the open sea, and builds on it", () => {
    const land = actOnHome(bareHome, { type: "raise", plots: [first, second] });
    const housed = actOnHome(land, build(first));

    expect(contentsOf(housed)).toEqual({
      land: [first, second].sort((a, b) => a - b),
      blocks: { [`${first}:0`]: "house teal" },
      paths: [],
    });
  });

  it("builds out over the sea and up in the air, since what's under holds it up", () => {
    const home = homeWith({ [first]: 2 }, [], [first]);

    expect(contentsOf(actOnHome(home, build(second, 1))).blocks).toHaveProperty(`${second}:1`);
    expect(contentsOf(actOnHome(home, build(second))).blocks).toHaveProperty(`${second}:0`);
  });

  it("never builds over what's there already, higher than houses go, or off the meadow", () => {
    const home = homeWith({ [first]: ["tower berry", "house teal"] });

    expect(actOnHome(home, build(first))).toBe(home);
    expect(actOnHome(home, build(second, 6))).toBe(home);
    expect(actOnHome(home, build(9999))).toBe(home);
  });

  it("puts a house in place of the path under it, but leaves the path under an arch", () => {
    const home = homeWith({}, [first]);

    expect(contentsOf(actOnHome(home, build(first))).paths).toEqual([]);
    expect(contentsOf(actOnHome(home, build(first, 1))).paths).toEqual([first]);
  });

  it("lays paths round houses, and over the sea", () => {
    const home = homeWith({ [first]: 1 }, [], [first]);

    expect(
      contentsOf(actOnHome(home, { type: "pave", plots: [first, second, third] })).paths.sort(),
    ).toEqual([second, third].sort());
  });

  it("repaints a block whatever shape it is, and leaves its shape alone", () => {
    const home = homeWith({ [first]: ["castle stone"] });
    const painted = actOnHome(home, {
      type: "paint",
      blocks: [
        { plot: first, storey: 0 },
        { plot: second, storey: 0 },
      ],
      paint: "berry",
    });

    expect(contentsOf(painted).blocks).toEqual({ [`${first}:0`]: "castle berry" });
  });

  it("takes away only what's asked for, leaving what stood on it up in the air", () => {
    const home = homeWith({ [first]: 2 }, [second], [first, second]);

    expect(
      contentsOf(actOnHome(home, clear({ blocks: [{ plot: first, storey: 0 }] }))).blocks,
    ).toEqual({ [`${first}:1`]: "house teal" });
    expect(contentsOf(actOnHome(home, clear({ paths: [second] }))).paths).toEqual([]);
    expect(contentsOf(actOnHome(home, clear({ land: [first] })))).toMatchObject({
      land: [second],
      blocks: home.town.blocks,
    });
  });

  it("takes down an old wall with the joints only it used, and builds nothing through one", () => {
    const { x, z } = p(-1, 6);
    const home: HomePlan = { ...homeWith({}), drawn: built(square(x - 0.6, z - 0.6, 1.2)) };
    const [wall] = Object.keys(home.drawn.walls);
    const { drawn } = actOnHome(home, clear({ walls: [wall as never] }));

    expect(actOnHome(home, build(first))).toBe(home);
    expect(Object.keys(drawn.walls)).toHaveLength(3);
    expect(Object.keys(drawn.nodes)).toHaveLength(4);
    expect(
      Object.keys(
        actOnHome(home, clear({ walls: Object.keys(home.drawn.walls) as never[] })).drawn.nodes,
      ),
    ).toEqual([]);
  });

  it("gives back the very same plan when there's nothing to do", () => {
    const home = homeWith({ [first]: 1 }, [second]);

    for (const action of [
      { type: "raise", plots: [first] },
      { type: "pave", plots: [first, second] },
      { type: "paint", blocks: [{ plot: first, storey: 0 }], paint: "teal" },
      clear({ blocks: [{ plot: third, storey: 0 }] }),
    ] satisfies HomeAction[]) {
      expect(actOnHome(home, action)).toBe(home);
    }
  });
});
