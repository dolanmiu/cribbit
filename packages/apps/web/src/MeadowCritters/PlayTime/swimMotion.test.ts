import { describe, expect, it } from "vitest";

import { pond } from "../../MeadowScenery/sceneryLayout";
import { dropAt, pondSurfaceAt, rippleAt, ripples, splashes } from "./swimMotion";

describe("rippleAt", () => {
  it("spreads each ring out from the swimmer as it fades", () => {
    const early = rippleAt(0, 0.1);
    const late = rippleAt(0, ripples.life - 0.1);

    expect(early.radius).toBeLessThan(late.radius);
    expect(early.opacity).toBeGreaterThan(late.opacity);
    expect(late.radius).toBeLessThanOrEqual(ripples.to);
  });

  it("keeps rings at different stages, one after another", () => {
    const radii = Array.from({ length: ripples.count }, (_, index) => rippleAt(index, 1).radius);

    expect(new Set(radii).size).toBe(ripples.count);
  });
});

describe("dropAt", () => {
  it("throws a drop up and lets it fall back into the water", () => {
    const thrown = dropAt(0, splashes.life / 2);
    const landed = dropAt(0, splashes.life * 0.999);

    expect(thrown.y).toBeGreaterThan(landed.y);
    expect(thrown.size).toBeGreaterThan(0);
  });

  it("hides the drops between splashes", () => {
    expect(dropAt(2, splashes.life + 0.1).size).toBe(0);
  });
});

describe("pondSurfaceAt", () => {
  it("is highest in the middle of the pond, as it's drawn as a low dome", () => {
    const middle = pondSurfaceAt(pond.at.x, pond.at.z);
    const edge = pondSurfaceAt(pond.at.x + pond.radiusX, pond.at.z);

    expect(middle).toBeCloseTo(pond.height * 2);
    expect(edge).toBeCloseTo(pond.height);
  });
});
