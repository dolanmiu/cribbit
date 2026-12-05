import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LifeHud } from "./LifeHud";

describe("LifeHud", () => {
  it("names the place, marks the sample data and centres the camera on request", () => {
    const onRecentre = vi.fn();
    render(<LifeHud onRecentre={onRecentre} panStatus="idle" />);

    expect(screen.getByRole("heading", { name: "Mossbell Meadow" })).toBeInTheDocument();
    expect(screen.getByText("POC · sample data")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge or press WASD to pan");

    fireEvent.click(screen.getByRole("button", { name: "Recentre camera" }));
    expect(onRecentre).toHaveBeenCalledOnce();
  });

  it("opens the options dialog from the tray", async () => {
    render(<LifeHud onRecentre={vi.fn()} panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Options" }));

    expect(await screen.findByRole("dialog", { name: "Options" })).toBeInTheDocument();
  });

  it("explains modes that are not ready instead of silently switching", () => {
    render(<LifeHud onRecentre={vi.fn()} panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    expect(screen.getByRole("status")).toHaveTextContent("Build tools aren't ready yet");

    const shop = screen.getByRole("button", { name: "Shop" });
    fireEvent.click(shop);
    fireEvent.click(shop);
    expect(shop).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("The shop hasn't opened yet");

    fireEvent.click(screen.getByRole("button", { name: "Live" }));
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge or press WASD to pan");
  });

  it("puts camera feedback ahead of the mode note", () => {
    const { rerender } = render(<LifeHud onRecentre={vi.fn()} panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    rerender(<LifeHud onRecentre={vi.fn()} panStatus="panning" />);
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    rerender(<LifeHud onRecentre={vi.fn()} panStatus="centred" />);
    expect(screen.getByRole("status")).toHaveTextContent("Camera centred");
  });
});
