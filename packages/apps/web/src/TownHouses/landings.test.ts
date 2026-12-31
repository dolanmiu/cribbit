import { describe, expect, it } from "vitest";

import { blockId, meadowGrid, type PlotId } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { landStorey } from "../town/land/raiseLand";
import { createLandings } from "./landings";

const [first] = nearPlots;
const beside = meadowGrid.plots[first].beside[0] as PlotId;
const far = nearPlots[80];

describe("createLandings", () => {
  it("leaves what was there from the start settled", () => {
    const landings = createLandings();

    landings.follow(townWith({ [first]: 2 }), 10);

    expect(landings.of(blockId(first, 0)).squash).toBe(0);
  });

  it("springs a new block up as it lands, and jolts only what it lands against", () => {
    const landings = createLandings();

    landings.follow(townWith({ [first]: 1, [far]: 1 }), 0);
    landings.follow(townWith({ [first]: 1, [far]: 1, [beside]: 1 }), 5);

    expect(landings.of(blockId(beside, 0))).toEqual({ at: 5, squash: 1 });
    expect(landings.of(blockId(first, 0)).at).toBeGreaterThan(5);
    expect(landings.of(blockId(first, 0)).squash).toBeLessThan(0.5);
    expect(landings.of(blockId(far, 0)).squash).toBe(0);
  });

  it("brings land up in turn as a stroke raises it, and never keeps anyone waiting", () => {
    const landings = createLandings();
    const raised = nearPlots.slice(0, 40);

    landings.follow(townWith({}, [], []), 0);
    landings.follow(townWith({}, [], raised), 5);

    const times = raised.map((plot) => landings.of(blockId(plot, landStorey)).at);

    expect(new Set(times).size).toBeGreaterThan(5);
    expect(Math.min(...times)).toBe(5);
    expect(Math.max(...times)).toBeLessThanOrEqual(5.5);
  });
});
