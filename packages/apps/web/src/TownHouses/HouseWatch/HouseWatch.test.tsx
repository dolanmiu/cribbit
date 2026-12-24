import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";

import { emptyPlan, housesOf, meadowGrid } from "@cribbit/crib/ground";
import { nearPlots, townWith } from "@cribbit/crib/testing/sampleTown";

import { createOpenHouses } from "../openHouses";
import { HouseWatch } from "./HouseWatch";

const [first, second] = [nearPlots[0], nearPlots[60]];
const home = { town: townWith({ [first]: 1, [second]: 1 }), drawn: emptyPlan };
const idOn = (plot: number) =>
  housesOf(meadowGrid, home.town).find(({ plots }) => plots.includes(plot))?.id ?? "";

/** Which of the two houses are open, a little while into watching them. */
const openIn = async (props: Partial<ComponentProps<typeof HouseWatch>>) => {
  const houses = createOpenHouses();
  const renderer = await ReactThreeTestRenderer.create(
    <HouseWatch
      home={home}
      houses={houses}
      mode="live"
      piece={null}
      whereabouts={new Map()}
      {...props}
    />,
  );

  await renderer.advanceFrames(5, 0.2);

  return [first, second].map((plot) => houses.isOpen(idOn(plot)));
};

describe("HouseWatch", () => {
  it("opens a house in Live while somebody's in it, or the piece whose card is open is", async () => {
    const { middle } = meadowGrid.plots[first];

    expect(await openIn({})).toEqual([false, false]);
    expect(await openIn({ whereabouts: new Map([["pip", middle]]) })).toEqual([true, false]);
    expect(await openIn({ piece: meadowGrid.plots[second].middle })).toEqual([false, true]);
  });

  it("opens every house in Buy, to furnish, and shuts every one in Build", async () => {
    const whereabouts = new Map([["pip", meadowGrid.plots[first].middle]]);

    expect(await openIn({ mode: "buy" })).toEqual([true, true]);
    expect(await openIn({ mode: "build", whereabouts })).toEqual([false, false]);
  });

  it("shows what's upstairs unless every house is open, when it would hide the rooms behind", () => {
    const houses = createOpenHouses();

    houses.open(new Set([idOn(first)]));
    expect(houses.isUpstairsShown()).toBe(true);

    houses.open("all");
    expect(houses.isUpstairsShown()).toBe(false);
  });
});
