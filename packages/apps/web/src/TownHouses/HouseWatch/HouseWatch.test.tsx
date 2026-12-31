import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";

import { emptyPlan, housesOf, meadowGrid, onStorey } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { createOpenHouses } from "../openHouses";
import { HouseWatch } from "./HouseWatch";

const [first, second] = [nearPlots[0], nearPlots[60]];
const home = { town: townWith({ [first]: 3, [second]: 1 }), drawn: emptyPlan };
const idOn = (plot: number) =>
  housesOf(meadowGrid, home.town).find(({ plots }) => plots.includes(plot))?.id ?? "";
/** Somewhere on a floor of the house on a plot, or on the stairs between two. */
const inHouse = (plot: number, storey: number) => onStorey(meadowGrid.plots[plot].middle, storey);

/** Which floor each of the two houses is open at, a little while into watching them. */
const floorsIn = async (props: Partial<ComponentProps<typeof HouseWatch>>) => {
  const houses = createOpenHouses();
  const renderer = await ReactThreeTestRenderer.create(
    <HouseWatch
      critter={null}
      floor={0}
      home={home}
      houses={houses}
      mode="live"
      piece={null}
      whereabouts={new Map()}
      {...props}
    />,
  );

  await renderer.advanceFrames(5, 0.2);

  return [first, second].map((plot) => houses.openingOf(idOn(plot))?.floor ?? null);
};

describe("HouseWatch", () => {
  it("opens a house in Live at the floor somebody's on, or the piece whose card is open is", async () => {
    expect(await floorsIn({})).toEqual([null, null]);
    expect(await floorsIn({ whereabouts: new Map([["pip", inHouse(first, 0)]]) })).toEqual([
      0,
      null,
    ]);
    expect(await floorsIn({ whereabouts: new Map([["pip", inHouse(first, 1)]]) })).toEqual([
      1,
      null,
    ]);
    expect(await floorsIn({ piece: inHouse(second, 0) })).toEqual([null, 0]);
  });

  it("goes up with somebody on the stairs once they're over halfway", async () => {
    const climbing = (up: number) =>
      floorsIn({ whereabouts: new Map([["pip", inHouse(first, up)]]) });

    expect(await climbing(0.4)).toEqual([0, null]);
    expect(await climbing(0.6)).toEqual([1, null]);
  });

  it("shows the highest of several floors with somebody on, unless another was asked for", async () => {
    const whereabouts = new Map([
      ["pip", inHouse(first, 0)],
      ["clover", inHouse(first, 2)],
    ]);

    expect(await floorsIn({ whereabouts })).toEqual([2, null]);
    expect(await floorsIn({ whereabouts, critter: "pip" })).toEqual([0, null]);
    expect(await floorsIn({ whereabouts, critter: "pip", piece: inHouse(first, 1) })).toEqual([
      1,
      null,
    ]);
  });

  it("opens every house in Buy at the floor being furnished, and shuts every one in Build", async () => {
    const whereabouts = new Map([["pip", inHouse(first, 0)]]);

    expect(await floorsIn({ mode: "buy" })).toEqual([0, 0]);
    expect(await floorsIn({ mode: "buy", floor: 2, whereabouts })).toEqual([2, 2]);
    expect(await floorsIn({ mode: "build", whereabouts })).toEqual([null, null]);
  });
});
