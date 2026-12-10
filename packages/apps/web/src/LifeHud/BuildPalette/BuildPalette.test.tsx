import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { BuildPalette } from "./BuildPalette";

/** The palette with nothing to undo or redo unless told otherwise. */
const renderPalette = (props: Partial<ComponentProps<typeof BuildPalette>> = {}) => {
  const handlers = { onToolChange: vi.fn(), onUndo: vi.fn(), onRedo: vi.fn() };

  render(<BuildPalette canRedo={false} canUndo={false} tool="door" {...handlers} {...props} />);

  return handlers;
};

describe("BuildPalette", () => {
  it("offers every build tool and shows which one is in hand", () => {
    renderPalette();

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Wall",
      "Door",
      "Window",
      "Remove",
      "Undo",
      "Redo",
    ]);
    expect(screen.getByRole("button", { name: "Door" })).toHaveAttribute("aria-pressed", "true");
  });

  it("switches tools, but never to no tool at all", () => {
    const { onToolChange } = renderPalette();

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Door" }));

    expect(onToolChange.mock.calls).toEqual([["remove"]]);
  });

  it("offers undo and redo only when there's something to take back or do again", () => {
    const { onUndo, onRedo } = renderPalette({ canUndo: true });

    expect(screen.getByRole("button", { name: "Redo" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));

    expect(onUndo).toHaveBeenCalledOnce();
    expect(onRedo).not.toHaveBeenCalled();
  });
});
