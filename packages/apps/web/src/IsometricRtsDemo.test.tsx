import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AccountProvider } from "./account/AccountContext";
import { pip } from "./account/fakeAccounts.test-utils";
import { emptyPlan } from "./building/plan/buildPlan";
import { sampleCrib } from "./crib/sampleCrib.test-utils";
import { IsometricRtsDemo } from "./IsometricRtsDemo";

import "@testing-library/jest-dom/vitest";

/** Whether the browser fails to give the meadow's canvas WebGL. */
const webGl = vi.hoisted(() => ({ fails: false }));

vi.mock("@react-three/fiber", async () => {
  const React = await import("react");

  return {
    Canvas: () => {
      if (webGl.fails) {
        throw new Error("Error creating WebGL context.");
      }

      return React.createElement("canvas", {
        "aria-label": "Isometric view of a small meadow",
        "data-testid": "r3f-canvas",
      });
    },
  };
});

const renderStage = () => {
  return render(
    <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
      <IsometricRtsDemo
        crib={sampleCrib()}
        editPlan={vi.fn(async () => ({ before: emptyPlan, after: emptyPlan }))}
        restorePlan={vi.fn(async () => true)}
        queueTask={vi.fn(async () => {})}
        stopTask={vi.fn()}
        undoTask={vi.fn()}
        tellTask={vi.fn(async () => true)}
        moveFurniture={vi.fn()}
        placeFurniture={vi.fn()}
        removeFurniture={vi.fn()}
        orderGroceries={vi.fn(async () => ({ delivered: {}, refused: null }))}
        sendCritter={vi.fn(async () => {})}
        keepTank={vi.fn(async () => {})}
        buyPetSupplies={vi.fn(async () => {})}
        plant={vi.fn(async () => {})}
        takeOutPlant={vi.fn(async () => {})}
        adoptPet={vi.fn(async () => {})}
        renamePet={vi.fn(async () => {})}
        setClock={vi.fn()}
        addPlugin={vi.fn(async () => {})}
        answerQuestion={vi.fn(async () => {})}
        removePlugin={vi.fn()}
        setHosting={vi.fn(async () => {})}
        setTaskLimit={vi.fn(async () => {})}
        setMergeOnAccept={vi.fn(async () => {})}
        withdrawTask={vi.fn()}
        reviewTask={vi.fn(async () => {})}
      />
    </AccountProvider>,
  );
};

describe("IsometricRtsDemo", () => {
  it("fills the screen with the meadow and floats one HUD over it", () => {
    renderStage();

    expect(screen.getByTestId("r3f-canvas")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Meadow controls" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Mossbell Meadow" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
      "Mossbell Meadow",
      "Pip's needs",
    ]);
  });

  it("keeps its controls, and says why the meadow is missing, when the browser can't draw it", () => {
    webGl.fails = true;
    // React reports the error it caught; that's expected here.
    const reported = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      renderStage();

      expect(screen.queryByTestId("r3f-canvas")).not.toBeInTheDocument();
      expect(
        screen.getByText("This browser can't draw the meadow, but its controls still work."),
      ).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Meadow controls" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Mossbell Meadow" })).toBeInTheDocument();
    } finally {
      webGl.fails = false;
      reported.mockRestore();
    }
  });

  it("shows camera activity when the pointer reaches an edge", () => {
    renderStage();

    const stage = screen.getByRole("region", { name: "Interactive isometric meadow" });
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, 800, 600));

    fireEvent.pointerMove(stage, { clientX: 810, clientY: 320 });
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    fireEvent.pointerMove(stage, { clientX: 410, clientY: 320 });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    fireEvent.pointerMove(stage, { clientX: 810, clientY: 320 });
    fireEvent.pointerLeave(stage);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    fireEvent.click(screen.getByRole("button", { name: "Recentre camera" }));
    expect(screen.getByRole("status")).toHaveTextContent("Camera centred");

    fireEvent.pointerMove(stage, { clientX: 410, clientY: 320 });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("supports keyboard panning and keeps it active when the pointer leaves", () => {
    renderStage();

    const stage = screen.getByRole("region", { name: "Interactive isometric meadow" });
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 800, 600));

    fireEvent.keyDown(stage, { key: "ArrowUp" });
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    fireEvent.pointerMove(stage, { clientX: 400, clientY: 300 });
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    fireEvent.pointerLeave(stage);
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    fireEvent.keyUp(stage, { key: "ArrowUp" });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("keeps the edge-pan status when a keyboard key is released at the edge", () => {
    renderStage();

    const stage = screen.getByRole("region", { name: "Interactive isometric meadow" });
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 800, 600));

    fireEvent.pointerMove(stage, { clientX: 800, clientY: 300 });
    fireEvent.keyDown(stage, { key: "d" });
    fireEvent.keyUp(stage, { key: "d" });

    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");
  });

  it("ignores unrelated keys and clears movement when focus leaves the scene", () => {
    renderStage();

    const stage = screen.getByRole("region", { name: "Interactive isometric meadow" });
    fireEvent.keyDown(stage, { key: "Enter" });
    fireEvent.keyUp(stage, { key: "Enter" });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    fireEvent.keyDown(stage, { key: "w" });
    fireEvent.blur(stage);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("opens the build palette in Build mode and puts the active tool's hint in the status", () => {
    renderStage();

    expect(screen.queryByRole("group", { name: "Build tools" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    expect(screen.getByRole("group", { name: "Build tools" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Wall" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Drag to draw a wall, or hold Shift for a straight one",
    );

    fireEvent.click(screen.getByRole("button", { name: "Window" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Click a wall to fit a window, and drag to slide it",
    );

    fireEvent.keyDown(screen.getByRole("region", { name: "Interactive isometric meadow" }), {
      key: "Escape",
    });
    expect(screen.getByRole("button", { name: "Window" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Live" }));
    expect(screen.queryByRole("group", { name: "Build tools" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("offers undo and redo while building, with nothing to take back yet", () => {
    renderStage();
    fireEvent.click(screen.getByRole("button", { name: "Build" }));

    const stage = screen.getByRole("region", { name: "Interactive isometric meadow" });
    const undo = screen.getByRole("button", { name: "Undo" });
    const pressed = fireEvent.keyDown(stage, { key: "z", ctrlKey: true });

    expect(undo).toBeDisabled();
    expect(screen.getByRole("button", { name: "Redo" })).toBeDisabled();
    // The key is the meadow's while building, so the browser's own undo stays out of it.
    expect(pressed).toBe(false);
    expect(fireEvent.keyDown(stage, { key: "z", ctrlKey: true, altKey: true })).toBe(true);
  });

  it("opens the catalogue in Buy mode, turns the piece in hand with R, and puts it back with Escape", () => {
    renderStage();
    const stage = screen.getByRole("region", { name: "Interactive isometric meadow" });

    fireEvent.click(screen.getByRole("button", { name: "Buy" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Pick something to buy, or click a piece to move it",
    );

    fireEvent.click(screen.getByRole("button", { name: "Bookshelf, 30 acorns" }));
    expect(screen.getByRole("button", { name: "Turn" })).toBeInTheDocument();

    fireEvent.keyDown(stage, { key: "r" });
    fireEvent.keyDown(stage, { key: "Escape" });
    expect(screen.queryByRole("button", { name: "Turn" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bookshelf, 30 acorns" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});
