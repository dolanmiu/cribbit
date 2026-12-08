import { describe, expect, it } from "vitest";

import { bubbleLean } from "./bubbleLean";

describe("bubbleLean", () => {
  it("leans two bubbles side by side apart, the left one left", () => {
    const heads = new Map([
      ["pip", { x: 510, y: 300 }],
      ["clover", { x: 496, y: 309 }],
    ]);

    expect(bubbleLean("clover", heads)).toBe("left");
    expect(bubbleLean("pip", heads)).toBe("right");
  });

  it("leans apart even when the two are level, by who they are", () => {
    const heads = new Map([
      ["pip", { x: 500, y: 300 }],
      ["clover", { x: 500, y: 300 }],
    ]);

    expect(bubbleLean("clover", heads)).toBe("left");
    expect(bubbleLean("pip", heads)).toBe("right");
  });

  it("keeps a bubble with nobody near over its critter's head", () => {
    const heads = new Map([
      ["pip", { x: 200, y: 300 }],
      ["clover", { x: 600, y: 300 }],
    ]);

    expect(bubbleLean("pip", heads)).toBe("centre");
    expect(bubbleLean("moss", heads)).toBe("centre");
  });
});
