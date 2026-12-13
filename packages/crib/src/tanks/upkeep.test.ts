import { describe, expect, it } from "vitest";

import {
  justTended,
  type StoredTank,
  tankBandOf,
  tankCareLasts,
  tankLevelsAt,
  tankOf,
  tendingShowsFor,
} from "./upkeep";

const kept: StoredTank = { furnitureId: "tank-1", tendedAt: 1000, cleanedAt: 400 };

describe("tankLevelsAt", () => {
  it("is full just after each care, and falls steadily to nothing", () => {
    const { tend } = tankCareLasts.aquarium;

    expect(tankLevelsAt("aquarium", kept, 1000).tend).toBe(100);
    expect(tankLevelsAt("aquarium", kept, 1000 + tend / 2).tend).toBeCloseTo(50);
    expect(tankLevelsAt("aquarium", kept, 1000 + tend * 2).tend).toBe(0);
  });

  it("falls more slowly for a terrarium's plants than an aquarium's fish", () => {
    const later = 1000 + 24 * 60;

    expect(tankLevelsAt("terrarium", kept, later).tend).toBeGreaterThan(
      tankLevelsAt("aquarium", kept, later).tend,
    );
  });

  it("counts each care from its own minute", () => {
    const levels = tankLevelsAt("aquarium", kept, 1000);

    expect(levels.clean).toBeLessThan(levels.tend);
  });

  it("counts a tank with no upkeep stored as freshly set up", () => {
    expect(tankLevelsAt("terrarium", null, 99_999)).toEqual({ tend: 100, clean: 100 });
  });
});

describe("tankBandOf", () => {
  it.each([
    [100, "fine"],
    [60, "fine"],
    [40, "fading"],
    [10, "neglected"],
  ] as const)("puts %i in the %s band", (level, band) => {
    expect(tankBandOf(level)).toBe(band);
  });
});

describe("justTended", () => {
  it("shows a tending for a few minutes after, and not before", () => {
    expect(justTended(kept, 1000)).toBe(true);
    expect(justTended(kept, 1000 + tendingShowsFor - 1)).toBe(true);
    expect(justTended(kept, 1000 + tendingShowsFor)).toBe(false);
    expect(justTended(kept, 999)).toBe(false);
    expect(justTended(null, 1000)).toBe(false);
  });
});

describe("tankOf", () => {
  it("finds a tank's upkeep by its piece, or none", () => {
    expect(tankOf([kept], "tank-1")).toBe(kept);
    expect(tankOf([kept], "tank-2")).toBeNull();
  });
});
