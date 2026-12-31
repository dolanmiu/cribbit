import { describe, expect, it } from "vitest";

import { emptyPlan, type HomePlan } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { actOnHome } from "./homeAction";
import { applied, changeBetween, isNoChange, noChange, reversed } from "./homeChange";
import { built, p } from "./planFixtures.test-utils";

const [first, second, third] = nearPlots;

const home: HomePlan = { town: townWith({ [first]: 1 }, [second]), drawn: emptyPlan };

/** A house built where the path was. */
const after = actOnHome(home, {
  type: "build",
  blocks: [{ plot: second, storey: 0 }],
  shape: "tower",
  paint: "mint",
});
const change = changeBetween(home, after);

describe("changeBetween", () => {
  it("keeps only what one stroke changed, as it was and as it is", () => {
    expect(change).toEqual({
      ...noChange,
      blocks: { [`${second}:0`]: { before: undefined, after: "tower mint" } },
      paths: { [second]: { before: true, after: undefined } },
    });
    expect(isNoChange(change)).toBe(false);
    expect(isNoChange(changeBetween(home, home))).toBe(true);
  });

  it("knows a plan stored and read back for the same plan", () => {
    const drawn = { ...home, drawn: built([p(0, 0), p(2, 0)]) };

    expect(isNoChange(changeBetween(drawn, structuredClone(drawn)))).toBe(true);
  });
});

describe("applied", () => {
  it("takes a change back, and makes it again", () => {
    expect(applied(after, reversed(change))).toEqual(home);
    expect(applied(home, change)).toEqual(after);
  });

  it("leaves alone what anyone else has built since", () => {
    const theirs = actOnHome(after, {
      type: "build",
      blocks: [{ plot: third, storey: 0 }],
      shape: "house",
      paint: "poppy",
    });
    const repainted = actOnHome(theirs, {
      type: "paint",
      blocks: [{ plot: second, storey: 0 }],
      paint: "berry",
    });

    expect(applied(theirs, reversed(change)).town.blocks).toEqual({
      [`${first}:0`]: "house teal",
      [`${third}:0`]: "house poppy",
    });
    // The block's theirs now, but the path under it is still there to put back.
    expect(applied(repainted, reversed(change)).town.blocks).toEqual(repainted.town.blocks);
  });

  it("gives back the very same plan when all of it has been built over", () => {
    expect(applied(home, reversed(change))).toBe(home);
  });
});
