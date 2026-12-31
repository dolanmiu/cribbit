import { describe, expect, it } from "vitest";

import { bareHome, type Block, emptyPlan, type HomePlan, meadowGrid } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { contentsOf, facing, pointerOver } from "../buildFixtures.test-utils";
import { buildReducer } from "./buildReducer";
import { type BuildEvent, createBuildState } from "./buildState";
import { describeBuild, ghostOf, shownHome } from "./buildView";

const [first, second] = nearPlots;

/** A plot next door to the first, and the side of the first it's on. */
const side = 0;
const beside = meadowGrid.plots[first].beside[side] as number;

const homeWith = (...town: Parameters<typeof townWith>): HomePlan => ({
  town: townWith(...town),
  drawn: emptyPlan,
});

const run = (home: HomePlan, events: readonly BuildEvent[], furnished: readonly Block[] = []) =>
  events.reduce(buildReducer, createBuildState(home, furnished));

const move = (plot: number, erasing = false): BuildEvent => ({
  type: "pointerMove",
  pointer: pointerOver(plot, erasing),
});
const press = (plot: number, erasing = false): BuildEvent => ({
  type: "pointerDown",
  pointer: pointerOver(plot, erasing),
});
const up: BuildEvent = { type: "pointerUp" };
const click = (plot: number, erasing = false) => [press(plot, erasing), up];

describe("building", () => {
  it("raises land from the sea, a house on the land, and a storey on the house, a click each", () => {
    const { home } = run(bareHome, [...click(first), ...click(first), ...click(first)]);

    expect(contentsOf(home)).toEqual({
      land: [first],
      blocks: { [`${first}:0`]: "house cream", [`${first}:1`]: "house cream" },
      paths: [],
    });
  });

  it("builds out from the side of a house, over the sea if need be", () => {
    const pointer = { ray: facing(first, side, 1), erasing: false };
    const { home } = run(homeWith({ [first]: 2 }, [], [first]), [
      { type: "pointerDown", pointer },
      up,
    ]);

    expect(contentsOf(home).blocks).toHaveProperty(`${beside}:1`, "house cream");
    expect(contentsOf(home).land).toEqual([first]);
  });

  it("builds in the shape and paint in hand, and takes the build tool up to do it", () => {
    const { home, tool } = run(homeWith({}), [
      { type: "chooseTool", tool: "path" },
      { type: "chooseShape", shape: "keep" },
      { type: "choosePaint", paint: "stone" },
      ...click(first),
    ]);

    expect(tool).toBe("build");
    expect(contentsOf(home).blocks).toEqual({ [`${first}:0`]: "keep stone" });
  });

  it("builds a row on one storey as a stroke is drawn, over everything between two looks", () => {
    const far = nearPlots[20];
    const state = run(homeWith({}), [press(first), move(far)]);
    const row = Object.keys(contentsOf(shownHome(state)).blocks);

    expect(row.length).toBeGreaterThan(2);
    expect(row).toEqual(expect.arrayContaining([`${first}:0`, `${far}:0`]));
    expect(row.every((id) => id.endsWith(":0"))).toBe(true);
    // It only shows, until the button comes up.
    expect(contentsOf(state.home).blocks).toEqual({});
    expect(contentsOf(buildReducer(state, up).home)).toEqual(contentsOf(shownHome(state)));
  });

  it("makes each stroke one edit, and none of a stroke that did nothing", () => {
    const once = run(bareHome, [press(first), move(second), up]);

    expect(once.edit?.serial).toBe(1);
    expect(once.edit?.action).toMatchObject({ type: "raise" });
    expect(run(bareHome, [press(first), { type: "cancel" }, up]).edit).toBeNull();
    expect(run(bareHome, [{ type: "chooseTool", tool: "paint" }, ...click(first)]).edit).toBeNull();
  });

  it("goes back to pointing at what's there once a stroke's done, for the next click", () => {
    const state = run(bareHome, click(first));

    expect(ghostOf(state)).toMatchObject({ doing: "adding", low: 0 });
    expect(describeBuild(state)).toBe("Click to build a house, or drag to build a row");
    expect(run(bareHome, [press(first), { type: "pointerLeave" }, up]).cursor.kind).toBe("idle");
  });
});

describe("the other tools", () => {
  it("lays a path over land and sea in a stroke, and goes round houses", () => {
    const housed = nearPlots[30];
    const { home } = run(homeWith({ [housed]: 1 }, [], [first, housed]), [
      { type: "chooseTool", tool: "path" },
      press(first),
      move(beside),
      up,
      ...click(housed),
    ]);

    expect(contentsOf(home).paths.sort()).toEqual([first, beside].sort());
  });

  it("repaints what's there, and keeps painting when another colour's picked", () => {
    const state = run(homeWith({ [first]: ["castle stone"] }), [
      { type: "chooseTool", tool: "paint" },
      { type: "choosePaint", paint: "poppy" },
      ...click(first),
    ]);

    expect(state.tool).toBe("paint");
    expect(contentsOf(state.home).blocks).toEqual({ [`${first}:0`]: "castle poppy" });
  });

  it("takes away a storey, then the house, a path, and the land, from the top down", () => {
    const steps = [3, 4, 5, 6].map(
      (count) =>
        run(
          { ...homeWith({ [first]: 1 }, [first], [first]) },
          [{ type: "chooseTool", tool: "remove" } as const, ...click(first)].concat(
            Array.from({ length: count - 3 }, () => click(first)).flat() as never,
          ),
        ).home,
    );

    expect(steps.map((home) => contentsOf(home))).toEqual([
      { land: [first], blocks: {}, paths: [first] },
      { land: [first], blocks: {}, paths: [] },
      { land: [], blocks: {}, paths: [] },
      { land: [], blocks: {}, paths: [] },
    ]);
  });

  it("takes away whatever the tool while the pointer's erasing, and leaves the tool as it was", () => {
    const { home, tool } = run(homeWith({ [first]: 2 }), click(first, true));

    expect(contentsOf(home).blocks).toEqual({ [`${first}:0`]: "house teal" });
    expect(tool).toBe("build");
  });

  it("won't take the ground away from under furniture, and says why", () => {
    const under = [{ plot: first, storey: 0 }];
    const state = run(homeWith({}, [], [first, second]), [move(first, true)], under);

    expect(ghostOf(state)).toBeNull();
    expect(describeBuild(state)).toBe("Furniture stands on that. Move it before taking it away");
    expect(
      contentsOf(run(homeWith({}, [], [first, second]), click(first, true), under).home).land,
    ).toHaveLength(2);
  });

  it("won't take a floor away from under furniture upstairs, but will the one over it", () => {
    const home = homeWith({ [first]: 3 });
    const upstairs = [{ plot: first, storey: 1 }];
    const lower = run(home, click(first, true), upstairs).home;

    expect(contentsOf(lower).blocks).toEqual(contentsOf(homeWith({ [first]: 2 })).blocks);
    expect(run(lower, click(first, true), upstairs).home).toEqual(lower);
    expect(describeBuild(run(lower, [move(first, true)], upstairs))).toBe(
      "Furniture stands on that. Move it before taking it away",
    );
  });
});

describe("what's shown", () => {
  it("outlines what a click would add, repaint or take away", () => {
    const home = homeWith({ [first]: 1 });
    const doing = (...events: BuildEvent[]) => ghostOf(run(home, events))?.doing;

    expect(doing(move(first))).toBe("adding");
    expect(doing({ type: "chooseTool", tool: "paint" }, move(first))).toBe("painting");
    expect(doing(move(first, true))).toBe("removing");
    expect(doing()).toBeUndefined();
    expect(doing(press(first))).toBeUndefined();
  });

  it("says why a click would do nothing", () => {
    expect(describeBuild(run(homeWith({ [first]: 6 }), [move(first)]))).toBe(
      "Nothing goes higher than 6 storeys",
    );
    expect(describeBuild(run(bareHome, [move(first)]))).toBe(
      "Click to raise land, or drag to raise more",
    );
    expect(describeBuild(run(bareHome, []))).toBe(
      "Click the sea to raise land, then click the land to build on it",
    );
  });

  it("takes the stored plan whenever it changes, without letting go of a stroke", () => {
    const theirs = homeWith({ [second]: 1 });
    const state = run(bareHome, [press(first), { type: "homeChanged", home: theirs }]);

    expect(state.home).toBe(theirs);
    expect(state.cursor.kind).toBe("stroke");
  });
});
