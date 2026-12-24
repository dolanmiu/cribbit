import { describe, expect, it } from "vitest";

import { findPath } from "../navigation/findPath";
import { meadowGrounds } from "../walking/meadowGrounds";
import { meadowGrid } from "./grid/meadowGrid";
import type { PlotId } from "./grid/townGrid";
import { isAfloat, shoreOf } from "./shore";
import { nearPlots, townWith } from "./town.test-utils";

const { plots } = meadowGrid;
const middleOf = (plot: PlotId) => plots[plot].middle;

/** Three plots in a row, and the two that go round the middle one. */
const row = nearPlots
  .flatMap((middle) =>
    ([0, 1] as const).map((side) => ({
      middle,
      from: plots[middle].beside[side],
      to: plots[middle].beside[side + 2],
    })),
  )
  .find(({ from, to }) => from !== null && to !== null) as {
  middle: PlotId;
  from: PlotId;
  to: PlotId;
};

describe("shoreOf", () => {
  it("has critters go by land where they can, and swim where they can't", () => {
    const { middle, from, to } = row;
    const swims = (land: PlotId[], paths: PlotId[] = []) => {
      const town = townWith({}, paths, land);
      const way =
        findPath(shoreOf(meadowGrid, town), meadowGrounds, middleOf(from), middleOf(to)) ?? [];

      expect(way.length).toBeGreaterThan(1);

      return way.slice(1).some((end, index) =>
        [0.1, 0.3, 0.5, 0.7, 0.9].some((along) =>
          isAfloat(town, {
            x: way[index].x + (end.x - way[index].x) * along,
            z: way[index].z + (end.z - way[index].z) * along,
          }),
        ),
      );
    };

    expect(swims([from, to])).toBe(true);
    expect(swims([from, middle, to])).toBe(false);
    // A path laid over the water between them is a bridge.
    expect(swims([from, to], [middle])).toBe(false);
  });
});
