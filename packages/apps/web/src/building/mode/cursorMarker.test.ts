import { describe, expect, it } from "vitest";

import { emptyPlan } from "@cribbit/crib/ground";

import { built, p } from "../planFixtures.test-utils";
import type { BuildCursor } from "./buildModeState";
import { cursorMarker } from "./cursorMarker";
import { pointer, stateWith } from "./modeFixtures.test-utils";

const plan = built([p(1, 2), p(5, 2)]);

const markerFor = (cursor: BuildCursor, tool: "wall" | "door" = "wall") => {
  return cursorMarker({ ...stateWith(plan, tool), cursor });
};

describe("cursorMarker", () => {
  it("marks where a wall would start, joined to a wall or joint close by", () => {
    expect(markerFor({ kind: "hover", pointer: pointer(p(3, 2.2)) })).toEqual({
      at: p(3, 2),
      joined: true,
    });
    expect(markerFor({ kind: "hover", pointer: pointer(p(5.1, 2.1)) })).toEqual({
      at: p(5, 2),
      joined: true,
    });
    expect(markerFor({ kind: "hover", pointer: pointer(p(3, 4)) })).toEqual({
      at: p(3, 4),
      joined: false,
    });
    expect(markerFor({ kind: "hover", pointer: pointer(p(-2, 4)) })).toEqual({
      at: p(0, 4),
      joined: false,
    });
  });

  it("marks where a wall being drawn would end", () => {
    const stroke = { kind: "stroke", points: [p(3, 4), p(3, 6)], straight: false } as const;

    expect(markerFor(stroke)).toEqual({ at: p(3, 6), joined: false });
    expect(markerFor({ ...stroke, points: [p(3, 4), p(3, 2.1)] })).toEqual({
      at: p(3, 2),
      joined: true,
    });
  });

  it("closes a long stroke that comes back to where it began", () => {
    const loop = {
      kind: "stroke",
      points: [p(3, 4), p(5, 4), p(5, 6), p(3.1, 4.2)],
      straight: false,
    } as const;

    expect(markerFor(loop)).toEqual({ at: p(3, 4), joined: true });
    expect(
      cursorMarker({
        ...stateWith(emptyPlan, "wall"),
        cursor: { ...loop, points: [p(3, 4), p(3.1, 4.2)] },
      }),
    ).toEqual({
      at: p(3.1, 4.2),
      joined: false,
    });
  });

  it("lines a straight wall up to the nearest 15°, unless its end joins something", () => {
    const straight = { kind: "stroke", points: [p(3, 4), p(5, 4.2)], straight: true } as const;
    const marker = markerFor(straight);

    expect(marker?.joined).toBe(false);
    expect(marker?.at.x).toBeCloseTo(3 + Math.hypot(2, 0.2));
    expect(marker?.at.z).toBeCloseTo(4);
    expect(markerFor({ ...straight, points: [p(3, 4), p(4.3, 2.2)] })).toEqual({
      at: p(4.3, 2),
      joined: true,
    });
  });

  it("marks nothing for other tools or while idle", () => {
    expect(markerFor({ kind: "hover", pointer: pointer(p(3, 4)) }, "door")).toBeNull();
    expect(markerFor({ kind: "idle" })).toBeNull();
  });
});
