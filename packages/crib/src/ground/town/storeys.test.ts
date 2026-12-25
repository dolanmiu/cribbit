import { describe, expect, it } from "vitest";

import { floorsUnder } from "../places/openPlots";
import { doorwaysOf } from "./doorways";
import { drumOf } from "./drums";
import { floorPlanOf } from "./floorPlan";
import { meadowGrid } from "./grid/meadowGrid";
import type { PlotId } from "./grid/townGrid";
import { apart, onTheirFloors, plotUnder, storeyHeight } from "./storeys";
import { nearPlots, townWith } from "./town.test-utils";

const { plots } = meadowGrid;
const [plot] = nearPlots;
const beside = plots[plot].beside.find((next) => next !== null) as PlotId;
const { middle } = plots[plot];

describe("apart", () => {
  it("counts the storeys between two spots, so one overhead isn't beside the other", () => {
    expect(apart({ x: 0, z: 0 }, { x: 3, z: 4 })).toBe(5);
    expect(apart({ x: 1, z: 1 }, { x: 1, z: 1, storey: 2 })).toBe(2 * storeyHeight);
  });
});

describe("plotUnder", () => {
  it("finds the floor under a spot, and none where a storey isn't built", () => {
    const town = townWith({ [plot]: 2 });

    expect(plotUnder(meadowGrid, town, middle, 1)).toBe(plot);
    expect(plotUnder(meadowGrid, town, middle, 2)).toBeNull();
    expect(plotUnder(meadowGrid, town, plots[beside].middle, 0)).toBeNull();
  });

  it("goes by a tower's own wall, which its plot's corners are outside", () => {
    const town = townWith({ [plot]: ["tower teal", "tower teal"] });
    const { radius } = drumOf(meadowGrid, town, plot, 1);
    const just = (share: number) => ({ x: middle.x + radius * share, z: middle.z });
    const [corner] = plots[plot].corners.map((point) => meadowGrid.points[point]);

    expect(plotUnder(meadowGrid, town, just(0.98), 1)).toBe(plot);
    expect(plotUnder(meadowGrid, town, just(1.02), 1)).toBeNull();
    expect(
      plotUnder(
        meadowGrid,
        town,
        { x: corner.x * 0.99 + middle.x * 0.01, z: corner.z * 0.99 + middle.z * 0.01 },
        1,
      ),
    ).toBeNull();
  });
});

describe("onTheirFloors", () => {
  const things = [
    { id: "bed", at: middle, storey: 2 },
    { id: "bench", at: { x: 6, z: 11 } },
  ];

  it("leaves everything as it is while its floor's there", () => {
    expect(onTheirFloors(townWith({ [plot]: 3 }), things)).toBe(things);
  });

  it("sets down what's lost its floor on the next there is", () => {
    const [bed, bench] = onTheirFloors(townWith({ [plot]: 2 }), things);

    expect(bed).toEqual({ ...things[0], storey: 1 });
    expect(bench).toBe(things[1]);
    expect(onTheirFloors(townWith({}), things)[0].storey).toBe(0);
  });
});

describe("floorPlanOf, upstairs", () => {
  it("has the walls of its own storey, and no doors", () => {
    const town = townWith({ [plot]: 2, [beside]: 1 });

    expect(doorwaysOf(meadowGrid, town)).not.toEqual([]);
    expect(Object.keys(floorPlanOf(meadowGrid, town, 0).walls)).toHaveLength(6);
    expect(Object.keys(floorPlanOf(meadowGrid, town, 1).walls)).toHaveLength(4);
    expect(floorPlanOf(meadowGrid, town, 1).openings).toEqual({});
  });
});

describe("floorsUnder", () => {
  it("says which floor each piece stands on, upstairs or on the ground", () => {
    const town = townWith({ [plot]: 2 });
    const plant = { id: "plant", kind: "potted-plant", at: middle, rotation: 0 } as const;

    expect(floorsUnder(town, [plant])).toEqual([{ plot, storey: 0 }]);
    expect(floorsUnder(town, [{ ...plant, storey: 1 }])).toEqual([{ plot, storey: 1 }]);
  });
});
