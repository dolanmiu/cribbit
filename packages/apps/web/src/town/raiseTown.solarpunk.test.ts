import { describe, expect, it } from "vitest";

import { meadowGrid, type PlotId } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";
import type { StoredBlock } from "@punktown/models";

import { sunStands } from "../sunStands";
import { countOf, heights, planOf } from "./raiseTown.test-utils";
import type { SheetArrays } from "./sheet/sheet";
import { footOf } from "./size";

/** A couple of dozen plots well apart from each other, so whatever's built on one stands by itself. */
const apart = nearPlots.reduce<PlotId[]>((chosen, plot) => {
  const { middle } = meadowGrid.plots[plot];
  const isClear = chosen.every((other) => {
    const { x, z } = meadowGrid.plots[other].middle;

    return Math.hypot(x - middle.x, z - middle.z) > 3.4;
  });

  return isClear && chosen.length < 24 ? [...chosen, plot] : chosen;
}, []);

/** The same building on every one of those plots. */
const manyOf = (...blocks: readonly StoredBlock[]) =>
  planOf(townWith(Object.fromEntries(apart.map((plot) => [plot, blocks])))).filter(({ id }) =>
    id.startsWith("house "),
  );

const raisedAll = (...blocks: readonly StoredBlock[]) =>
  manyOf(...blocks).map(({ raise }) => raise());

/** Which way each corner of one stuff looks. */
const waysOf = ({ normals }: SheetArrays) =>
  Array.from({ length: normals.length / 3 }, (_, at) => normals.slice(at * 3, at * 3 + 3));

describe("the roofs of a solarpunk town", () => {
  it("lays some with turf and tiles the rest, each the same all over", () => {
    const covers = raisedAll("house teal").map((sheets) => ({
      turf: countOf(sheets, "turf") > 0,
      tiles: countOf(sheets, "tiles") > 0,
    }));

    expect(covers.length).toBeGreaterThan(10);
    expect(covers.some(({ turf }) => turf)).toBe(true);
    expect(covers.some(({ turf, tiles }) => tiles && !turf)).toBe(true);
  });

  it("never lays turf on a spire, which is too steep for it", () => {
    const spires = raisedAll("house teal", "house teal", "house teal");

    expect(spires.every((sheets) => countOf(sheets, "tiles") > 0)).toBe(true);
    expect(spires.every((sheets) => countOf(sheets, "turf") === 0)).toBe(true);
  });

  it("turns every solar panel to face the sun and the sky", () => {
    const panels = raisedAll("house teal", "house teal").flatMap(({ arrays }) =>
      waysOf(arrays.panels),
    );
    const [x, , z] = sunStands;

    expect(panels.length).toBeGreaterThan(0);
    expect(panels.every(([nx, ny, nz]) => ny > 0 && nx * x + nz * z > 0)).toBe(true);
  });

  it("plants the tops of castles and keeps", () => {
    for (const block of ["castle stone", "keep stone"] as const) {
      const tops = raisedAll(block);

      expect(tops.every((sheets) => countOf(sheets, "turf") > 0)).toBe(true);
      expect(new Set(tops.map((sheets) => countOf(sheets, "plain"))).size).toBeGreaterThan(1);
    }
  });

  it("caps round towers with hats, domes and domes of glass", () => {
    const caps = raisedAll("tower teal").map((sheets) => {
      const glass = heights(sheets, "glass").filter((y) => y > footOf(1) + 0.1).length;
      const tiled = heights(sheets, "tiles").length > 0;

      return tiled ? (glass > 0 ? "dome" : "hat") : "glass dome";
    });

    expect(new Set(caps)).toEqual(new Set(["hat", "dome", "glass dome"]));
  });
});

describe("the wind wheels of a town", () => {
  const spires = ["house teal", "house teal", "house teal"] as const;

  it("turns one over some of the tallest roofs, and flies flags from the others", () => {
    const wheels = manyOf(...spires).map(({ turning }) => turning.length);

    expect(new Set(wheels)).toEqual(new Set([0, 1]));
  });

  it("stands each clear over its building, and moves it up when the building grows", () => {
    const [low, tall] = [manyOf(...spires), manyOf(...spires, "house teal")].map((buildings) =>
      buildings.flatMap(({ turning }) => turning.map(({ at: [, y], size }) => y - size)),
    );

    expect(low.every((foot) => foot > footOf(3) + 1)).toBe(true);
    expect(tall).toHaveLength(low.length);
    expect(Math.min(...tall)).toBeGreaterThan(Math.max(...low));
  });

  it("puts none on an ordinary roof", () => {
    expect(manyOf("house teal").every(({ turning }) => turning.length === 0)).toBe(true);
  });
});

describe("what's strung over a street", () => {
  it("lights some streets with lanterns, and hangs flags over the others", () => {
    const rows = Object.fromEntries(
      nearPlots
        .filter((plot) => Math.floor(meadowGrid.plots[plot].middle.x / 1.4) % 2 === 0)
        .map((plot) => [plot, 2]),
    );
    const strings = planOf(townWith(rows, nearPlots)).filter(({ id }) => id.startsWith("bunting"));
    const lit = strings.filter(({ raise }) => countOf(raise(), "glass") > 0);

    expect(lit.length).toBeGreaterThan(0);
    expect(lit.length).toBeLessThan(strings.length);
  });
});
