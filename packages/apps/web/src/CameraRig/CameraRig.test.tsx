import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PanDirection, PointerPosition } from "../edgePan";
import { CameraRig } from "./CameraRig";

const fiberHarness = vi.hoisted(() => ({
  camera: {
    position: { x: 12, y: 16, z: 12 },
    lookAt: vi.fn(),
  },
  size: { width: 800, height: 600 },
}));

vi.mock("@react-three/fiber", () => ({
  useFrame: (callback: (state: object, delta: number) => void) => callback({}, 1 / 60),
  useThree: (
    selector: (state: {
      camera: typeof fiberHarness.camera;
      size: typeof fiberHarness.size;
    }) => unknown,
  ) => selector({ camera: fiberHarness.camera, size: fiberHarness.size }),
}));

afterEach(() => {
  fiberHarness.camera.position = { x: 12, y: 16, z: 12 };
  fiberHarness.camera.lookAt.mockClear();
});

describe("CameraRig", () => {
  it("aims at the meadow and pans from edge input", () => {
    const pointerRef = { current: { x: 800, y: 300 } satisfies PointerPosition };
    const keyboardDirectionRef = { current: null satisfies PanDirection | null };
    const resetRequestRef = { current: 0 };

    render(
      <CameraRig
        pointerRef={pointerRef}
        keyboardDirectionRef={keyboardDirectionRef}
        resetRequestRef={resetRequestRef}
      />,
    );

    expect(fiberHarness.camera.lookAt).toHaveBeenCalledWith(0, 0, 0);
    expect(fiberHarness.camera.position.x).toBeGreaterThan(12);
    expect(fiberHarness.camera.position.z).toBeLessThan(12);
  });

  it("prioritizes active keyboard input over the pointer edge", () => {
    const pointerRef = { current: { x: 800, y: 300 } satisfies PointerPosition };
    const keyboardDirectionRef = {
      current: { x: -Math.SQRT1_2, z: Math.SQRT1_2 } satisfies PanDirection,
    };
    const resetRequestRef = { current: 0 };

    render(
      <CameraRig
        pointerRef={pointerRef}
        keyboardDirectionRef={keyboardDirectionRef}
        resetRequestRef={resetRequestRef}
      />,
    );

    expect(fiberHarness.camera.position.x).toBeLessThan(12);
    expect(fiberHarness.camera.position.z).toBeGreaterThan(12);
  });

  it("returns the camera to its starting position after a reset request", () => {
    const pointerRef = { current: null satisfies PointerPosition | null };
    const keyboardDirectionRef = { current: null satisfies PanDirection | null };
    const resetRequestRef = { current: 0 };
    const renderRig = () => (
      <CameraRig
        pointerRef={pointerRef}
        keyboardDirectionRef={keyboardDirectionRef}
        resetRequestRef={resetRequestRef}
      />
    );
    const { rerender } = render(renderRig());

    fiberHarness.camera.position = { x: 21, y: 16, z: -19 };
    resetRequestRef.current = 1;
    rerender(renderRig());

    expect(fiberHarness.camera.position).toEqual({ x: 12, y: 16, z: 12 });
  });
});
