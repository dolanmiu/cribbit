import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PanDirection, PointerPosition } from "./edgePan";
import { CameraRig, IsometricRtsDemo } from "./IsometricRtsDemo";

import "@testing-library/jest-dom/vitest";

const fiberHarness = vi.hoisted(() => ({
  camera: {
    position: { x: 12, y: 16, z: 12 },
    lookAt: vi.fn(),
  },
  size: { width: 800, height: 600 },
}));

vi.mock("@react-three/fiber", async () => {
  const React = await import("react");

  return {
    Canvas: () =>
      React.createElement("canvas", {
        "aria-label": "Isometric view of a small meadow",
        "data-testid": "r3f-canvas",
      }),
    useFrame: (callback: (state: object, delta: number) => void) => callback({}, 1 / 60),
    useThree: (
      selector: (state: {
        camera: typeof fiberHarness.camera;
        size: typeof fiberHarness.size;
      }) => unknown,
    ) => selector({ camera: fiberHarness.camera, size: fiberHarness.size }),
  };
});

afterEach(() => {
  fiberHarness.camera.position = { x: 12, y: 16, z: 12 };
  fiberHarness.camera.lookAt.mockClear();
});

describe("IsometricRtsDemo", () => {
  it("renders the meadow, preview canvas, and edge-pan instructions", () => {
    render(<IsometricRtsDemo />);

    expect(screen.getByRole("heading", { name: "Mossbell Meadow" })).toBeInTheDocument();
    expect(screen.getByTestId("r3f-canvas")).toBeInTheDocument();
    expect(screen.getAllByTestId("edge-cue")).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Reset view" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge to pan");
    expect(screen.getByText("Illustrative scene · no gameplay data")).toBeInTheDocument();
  });

  it("shows camera activity when the pointer reaches an edge", () => {
    render(<IsometricRtsDemo />);

    const stage = screen.getByRole("region", { name: "Interactive isometric meadow" });
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, 800, 600));

    fireEvent.pointerMove(stage, { clientX: 810, clientY: 320 });
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    fireEvent.pointerMove(stage, { clientX: 410, clientY: 320 });
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge to pan");

    fireEvent.pointerMove(stage, { clientX: 810, clientY: 320 });
    fireEvent.pointerLeave(stage);
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge to pan");

    fireEvent.click(screen.getByRole("button", { name: "Reset view" }));
    expect(screen.getByRole("status")).toHaveTextContent("Camera centered");

    fireEvent.pointerMove(stage, { clientX: 410, clientY: 320 });
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge to pan");
  });

  it("supports keyboard panning and keeps it active when the pointer leaves", () => {
    render(<IsometricRtsDemo />);

    const stage = screen.getByRole("region", { name: "Interactive isometric meadow" });
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 800, 600));

    fireEvent.keyDown(stage, { key: "ArrowUp" });
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    fireEvent.pointerMove(stage, { clientX: 400, clientY: 300 });
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    fireEvent.pointerLeave(stage);
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    fireEvent.keyUp(stage, { key: "ArrowUp" });
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge to pan");
  });

  it("keeps the edge-pan status when a keyboard key is released at the edge", () => {
    render(<IsometricRtsDemo />);

    const stage = screen.getByRole("region", { name: "Interactive isometric meadow" });
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 800, 600));

    fireEvent.pointerMove(stage, { clientX: 800, clientY: 300 });
    fireEvent.keyDown(stage, { key: "d" });
    fireEvent.keyUp(stage, { key: "d" });

    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");
  });

  it("ignores unrelated keys and clears movement when focus leaves the scene", () => {
    render(<IsometricRtsDemo />);

    const stage = screen.getByRole("region", { name: "Interactive isometric meadow" });
    fireEvent.keyDown(stage, { key: "Enter" });
    fireEvent.keyUp(stage, { key: "Enter" });
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge to pan");

    fireEvent.keyDown(stage, { key: "w" });
    fireEvent.blur(stage);
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge to pan");
  });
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
