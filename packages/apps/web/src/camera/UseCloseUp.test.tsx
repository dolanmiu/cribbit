import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { bareHome, type HomePlan, meadowGrid } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import type { InSight } from "./orbit";
import { useCloseUp } from "./useCloseUp";

const [plot] = nearPlots;
const { middle } = meadowGrid.plots[plot];

const closeUpIn = (home: HomePlan) => {
  const comeCloserTo = vi.fn<(at: { x: number; z: number }, isInSight?: InSight) => void>();
  const { result } = renderHook(() =>
    useCloseUp({ comeCloserTo, home, whereabouts: new Map([["pip", middle]]) }),
  );

  return { closeUpOn: result.current, comeCloserTo };
};

describe("useCloseUp", () => {
  it("brings the view to wherever a critter has got to", () => {
    const { closeUpOn, comeCloserTo } = closeUpIn(bareHome);

    closeUpOn("pip");
    expect(comeCloserTo).toHaveBeenCalledExactlyOnceWith(middle, expect.any(Function));
  });

  it("stays where it is for a critter that isn't out in the meadow", () => {
    const { closeUpOn, comeCloserTo } = closeUpIn(bareHome);

    closeUpOn("moss");
    expect(comeCloserTo).not.toHaveBeenCalled();
  });

  it("says where a critter is hidden from by what's built", () => {
    const next = meadowGrid.plots[plot].beside[0] as number;
    const { closeUpOn, comeCloserTo } = closeUpIn({
      ...bareHome,
      town: townWith({ [next]: 3 }),
    });
    const beyond = meadowGrid.plots[next].middle;
    const eye = (way: 1 | -1) =>
      [
        middle.x + (beyond.x - middle.x) * 6 * way,
        4,
        middle.z + (beyond.z - middle.z) * 6 * way,
      ] as const;

    closeUpOn("pip");

    const isInSight = comeCloserTo.mock.calls[0][1];

    expect(isInSight?.(eye(1))).toBe(false);
    expect(isInSight?.(eye(-1))).toBe(true);
  });

  it("sees into the house a critter is in, which opens up to show it", () => {
    const { closeUpOn, comeCloserTo } = closeUpIn({
      ...bareHome,
      town: townWith({ [plot]: 3 }),
    });

    closeUpOn("pip");
    expect(comeCloserTo.mock.calls[0][1]?.([middle.x + 8, 9, middle.z + 8])).toBe(true);
  });
});
