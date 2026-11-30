import { describe, expect, it } from "vitest";

import {
  type CameraPosition,
  getEdgePanDirection,
  getKeyboardPanDirection,
  panCamera,
} from "./edgePan";

describe("getEdgePanDirection", () => {
  it("returns no direction for a missing pointer or invalid viewport", () => {
    expect(getEdgePanDirection(null, 800, 600)).toBeNull();
    expect(getEdgePanDirection({ x: 10, y: 10 }, 0, 600)).toBeNull();
    expect(getEdgePanDirection({ x: 10, y: 10 }, 800, 0)).toBeNull();
    expect(getEdgePanDirection({ x: 10, y: 10 }, 800, 600, 0)).toBeNull();
  });

  it("does not pan from the center of the viewport", () => {
    expect(getEdgePanDirection({ x: 400, y: 300 }, 800, 600)).toBeNull();
  });

  it.each([
    ["left", { x: 0, y: 300 }, -Math.SQRT1_2, Math.SQRT1_2],
    ["right", { x: 800, y: 300 }, Math.SQRT1_2, -Math.SQRT1_2],
    ["top", { x: 400, y: 0 }, -Math.SQRT1_2, -Math.SQRT1_2],
    ["bottom", { x: 400, y: 600 }, Math.SQRT1_2, Math.SQRT1_2],
  ])("pans toward the %s edge", (_edge, pointer, x, z) => {
    const direction = getEdgePanDirection(pointer, 800, 600);

    expect(direction).not.toBeNull();
    expect(direction?.x).toBeCloseTo(x, 14);
    expect(direction?.z).toBeCloseTo(z, 14);
  });

  it("eases movement near the edge and normalizes corner movement", () => {
    expect(getEdgePanDirection({ x: 32, y: 300 }, 800, 600)).toEqual({
      x: -Math.SQRT1_2 / 2,
      z: Math.SQRT1_2 / 2,
    });

    expect(getEdgePanDirection({ x: 800, y: 0 }, 800, 600)).toEqual({
      x: 0,
      z: -1,
    });
  });
});

describe("getKeyboardPanDirection", () => {
  it.each([
    ["ArrowLeft", { x: -Math.SQRT1_2, z: Math.SQRT1_2 }],
    ["ArrowRight", { x: Math.SQRT1_2, z: -Math.SQRT1_2 }],
    ["ArrowUp", { x: -Math.SQRT1_2, z: -Math.SQRT1_2 }],
    ["ArrowDown", { x: Math.SQRT1_2, z: Math.SQRT1_2 }],
    ["A", { x: -Math.SQRT1_2, z: Math.SQRT1_2 }],
    ["D", { x: Math.SQRT1_2, z: -Math.SQRT1_2 }],
    ["W", { x: -Math.SQRT1_2, z: -Math.SQRT1_2 }],
    ["S", { x: Math.SQRT1_2, z: Math.SQRT1_2 }],
  ])("maps %s to a camera direction", (key, direction) => {
    expect(getKeyboardPanDirection(key)).toEqual(direction);
  });

  it("ignores keys that do not pan the camera", () => {
    expect(getKeyboardPanDirection("Enter")).toBeNull();
  });
});

describe("panCamera", () => {
  it("does not move for a missing direction or a non-positive frame delta", () => {
    const position: CameraPosition = { x: 2, y: 14, z: -3 };

    panCamera(position, null, 1 / 60);
    panCamera(position, { x: 1, z: 0 }, 0);
    panCamera(position, { x: 1, z: 0 }, -1);

    expect(position).toEqual({ x: 2, y: 14, z: -3 });
  });

  it("moves in the requested direction without changing camera height", () => {
    const position: CameraPosition = { x: 0, y: 14, z: 0 };

    panCamera(position, { x: 1, z: -1 }, 0.1);

    expect(position).toEqual({ x: 0.4, y: 14, z: -0.4 });
  });

  it("clamps camera movement to the map bounds", () => {
    const position: CameraPosition = { x: 4.9, y: 14, z: -4.9 };

    panCamera(position, { x: 1, z: -1 }, 1, 8, 5);

    expect(position).toEqual({ x: 5, y: 14, z: -5 });
  });
});
