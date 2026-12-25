import { describe, expect, it } from "vitest";

import { emptyPlan, meadowGrid, onStorey, type PlotId } from "@cribbit/crib/ground";
import { nearPlots, townWith } from "@cribbit/crib/testing/sampleTown";

import { floorsInView, housesUnder } from "./floorsInView";

const [plot] = nearPlots;
const beside = meadowGrid.plots[plot].beside[0] as PlotId;
const home = { town: townWith({ [plot]: 3 }), drawn: emptyPlan };
const inside = (storey: number) => onStorey(meadowGrid.plots[plot].middle, storey);
const outside = onStorey(meadowGrid.plots[nearPlots[60]].middle, 0);

/** What's in view with the house open at a floor, or shut. */
const withFloor = (floor: number | null) => {
  const view = floorsInView(home, () => (floor === null ? null : { floor, capped: false }));
  const storeys = [0, 1, 2];

  return {
    shown: storeys.filter((storey) => view.isShown(inside(storey))),
    pressed: storeys.filter((storey) => view.isInReach(inside(storey))),
    outside: view.isShown(outside) && view.isInReach(outside),
  };
};

describe("floorsInView", () => {
  it("shows what's upstairs only while there's a floor drawn under it", () => {
    expect(withFloor(0)).toEqual({ shown: [0], pressed: [0], outside: true });
    expect(withFloor(1)).toEqual({ shown: [0, 1], pressed: [1], outside: true });
    expect(withFloor(2)).toEqual({ shown: [0, 1, 2], pressed: [2], outside: true });
  });

  it("lets anyone in a shut house be pressed, which opens it", () => {
    expect(withFloor(null)).toEqual({ shown: [0], pressed: [0, 1, 2], outside: true });
  });
});

describe("housesUnder", () => {
  it("knows every building a room upstairs is part of, where it goes on over the one next door", () => {
    const [cream, teal] = ["house cream", "house teal"] as const;
    const town = townWith({ [plot]: [cream, cream], [beside]: [teal, cream] });
    const here = housesUnder({ town, drawn: emptyPlan });
    const [one, other] = [plot, beside].map(here.over);

    expect(here.sharing({ plot, storey: 0 })).toEqual([one]);
    expect(new Set(here.sharing({ plot, storey: 1 }))).toEqual(new Set([one, other]));
    expect(here.at(outside)).toBeNull();
  });
});
