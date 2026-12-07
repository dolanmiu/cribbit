import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { BuildPalette } from "./BuildPalette";

describe("BuildPalette", () => {
  it("offers every build tool and shows which one is in hand", () => {
    render(<BuildPalette onToolChange={vi.fn()} tool="door" />);

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Wall",
      "Door",
      "Window",
      "Remove",
    ]);
    expect(screen.getByRole("button", { name: "Door" })).toHaveAttribute("aria-pressed", "true");
  });

  it("switches tools, but never to no tool at all", () => {
    const onToolChange = vi.fn();
    render(<BuildPalette onToolChange={onToolChange} tool="door" />);

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Door" }));

    expect(onToolChange.mock.calls).toEqual([["remove"]]);
  });
});
