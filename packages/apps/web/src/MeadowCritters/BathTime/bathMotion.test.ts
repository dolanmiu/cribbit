import { describe, expect, it } from "vitest";

import { bubbleAt, dropAt, dropCount, puffAt, puffCount, sudsShapes } from "./bathMotion";

/** Moments a tenth of a second apart, over a while. */
const moments = Array.from({ length: 200 }, (_, tick) => tick / 10);

describe("bubbleAt", () => {
  it("keeps every bubble within reach of where it rises from", () => {
    for (const [kind, shape] of Object.entries(sudsShapes)) {
      for (let index = 0; index < shape.count; index += 1) {
        for (const seconds of moments) {
          const { x, y, z, size } = bubbleAt(kind as keyof typeof sudsShapes, index, seconds);

          expect(Math.hypot(x, z)).toBeLessThanOrEqual(shape.wide + 0.031);
          expect(y).toBeGreaterThanOrEqual(shape.from[0]);
          expect(y).toBeLessThanOrEqual(shape.from[1] + shape.rise);
          expect(size).toBeLessThanOrEqual(shape.sizes[1]);
        }
      }
    }
  });

  it("pops each bubble now and then, and blows a new one", () => {
    const sizes = moments.map((seconds) => bubbleAt("shower", 0, seconds).size);

    expect(sizes.some((size) => size === 0)).toBe(true);
    expect(sizes.some((size) => size > 0)).toBe(true);
  });

  it("is the same at the same moment, so every frame agrees", () => {
    expect(bubbleAt("bath", 3, 7.25)).toEqual(bubbleAt("bath", 3, 7.25));
  });
});

describe("puffAt", () => {
  it("rises, grows and fades away", () => {
    for (let index = 0; index < puffCount; index += 1) {
      for (const seconds of moments) {
        const { y, opacity } = puffAt(index, seconds);

        expect(y).toBeGreaterThanOrEqual(0);
        expect(opacity).toBeGreaterThanOrEqual(0);
        expect(opacity).toBeLessThan(0.5);
      }
    }
  });
});

describe("dropAt", () => {
  it("falls from the head to the tray and no further", () => {
    for (let index = 0; index < dropCount; index += 1) {
      for (const seconds of moments) {
        const { y } = dropAt(index, seconds, 1.2);

        expect(y).toBeLessThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(-1.2);
      }
    }
  });
});
