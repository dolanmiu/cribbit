import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { BuildPalette } from "./BuildPalette";

/** The palette with a cream house in hand, and nothing to undo or redo unless told otherwise. */
const renderPalette = (props: Partial<ComponentProps<typeof BuildPalette>> = {}) => {
  const handlers = {
    chooseTool: vi.fn(),
    chooseShape: vi.fn(),
    choosePaint: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
  };
  const toggle = vi.fn();

  render(
    <BuildPalette
      canRedo={false}
      canUndo={false}
      paint="cream"
      shape="house"
      sound={{ on: true, toggle }}
      tool="build"
      {...handlers}
      {...props}
    />,
  );

  return { ...handlers, toggle };
};

const namesIn = (group: string) =>
  within(screen.getByRole("group", { name: group }))
    .getAllByRole("button")
    .map((button) => button.textContent);

const button = (name: string) => screen.getByRole("button", { name });

describe("BuildPalette", () => {
  it("offers what to build and what to build it with, and shows what's in hand", () => {
    renderPalette();

    expect(namesIn("What to build")).toEqual(["House", "Tower", "Castle", "Keep"]);
    expect(namesIn("Build tools")).toEqual(["Build", "Path", "Paint", "Remove"]);
    expect(button("House")).toHaveAttribute("aria-pressed", "true");
    expect(button("Build")).toHaveAttribute("aria-pressed", "true");
    expect(button("Cream")).toHaveAttribute("aria-pressed", "true");
    expect(button("Tower")).toHaveAttribute("aria-pressed", "false");
  });

  it("switches shapes, paints and tools, but never to none at all", () => {
    const { chooseTool, chooseShape, choosePaint } = renderPalette();

    fireEvent.click(button("Remove"));
    fireEvent.click(button("Build"));
    fireEvent.click(button("Keep"));
    fireEvent.click(button("Mint"));

    expect(chooseTool.mock.calls).toEqual([["remove"], ["build"]]);
    expect(chooseShape.mock.calls).toEqual([["keep"]]);
    expect(choosePaint.mock.calls).toEqual([["mint"]]);
  });

  it("marks no shape or paint while the tool in hand has no use for them", () => {
    renderPalette({ tool: "path" });

    expect(button("Path")).toHaveAttribute("aria-pressed", "true");
    expect(button("House")).toHaveAttribute("aria-pressed", "false");
    expect(button("Cream")).toHaveAttribute("aria-pressed", "false");
  });

  it("offers undo and redo only when there's something to take back or do again", () => {
    const { undo, redo } = renderPalette({ canUndo: true });

    expect(button("Redo")).toBeDisabled();
    fireEvent.click(button("Undo"));
    fireEvent.click(button("Redo"));

    expect(undo).toHaveBeenCalledOnce();
    expect(redo).not.toHaveBeenCalled();
  });

  it("turns building's sounds off and on", () => {
    const { toggle } = renderPalette();

    expect(button("Sound")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(button("Sound"));

    expect(toggle).toHaveBeenCalledOnce();
  });
});
