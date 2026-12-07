import { fireEvent, render, screen } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { BuildTool } from "../building/mode/buildTools";
import { LifeHud } from "./LifeHud";
import type { HudMode } from "./ModeSwitch/ModeSwitch";

type HarnessProps = Pick<ComponentProps<typeof LifeHud>, "panStatus"> & {
  onRecentre?: () => void;
  buildNote?: string;
};

/** Owns the mode and tool the way the stage does, so switching behaves as in the app. */
function Harness({ panStatus, onRecentre = vi.fn(), buildNote }: HarnessProps) {
  const [mode, setMode] = useState<HudMode>("live");
  const [tool, setTool] = useState<BuildTool>("wall");

  return (
    <LifeHud
      build={{ tool, note: buildNote ?? `Using the ${tool} tool`, onToolChange: setTool }}
      mode={mode}
      onModeChange={setMode}
      onRecentre={onRecentre}
      panStatus={panStatus}
    />
  );
}

describe("LifeHud", () => {
  it("names the place, marks the sample data and centres the camera on request", () => {
    const onRecentre = vi.fn();
    render(<Harness onRecentre={onRecentre} panStatus="idle" />);

    expect(screen.getByRole("heading", { name: "Mossbell Meadow" })).toBeInTheDocument();
    expect(screen.getByText("POC · sample data")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge or press WASD to pan");

    fireEvent.click(screen.getByRole("button", { name: "Recentre camera" }));
    expect(onRecentre).toHaveBeenCalledOnce();
  });

  it("opens the options dialog from the tray", async () => {
    render(<Harness panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Options" }));

    expect(await screen.findByRole("dialog", { name: "Options" })).toBeInTheDocument();
  });

  it("raises the build palette in Build mode and reports the build note", () => {
    render(<Harness panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    expect(screen.getByRole("status")).toHaveTextContent("Using the wall tool");

    fireEvent.click(screen.getByRole("button", { name: "Door" }));
    expect(screen.getByRole("status")).toHaveTextContent("Using the door tool");

    fireEvent.click(screen.getByRole("button", { name: "Live" }));
    expect(screen.queryByRole("group", { name: "Build tools" })).not.toBeInTheDocument();
  });

  it("explains a mode that is not ready instead of silently switching", () => {
    render(<Harness panStatus="idle" />);

    const shop = screen.getByRole("button", { name: "Shop" });
    fireEvent.click(shop);
    fireEvent.click(shop);
    expect(shop).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("The shop hasn't opened yet");

    fireEvent.click(screen.getByRole("button", { name: "Live" }));
    expect(screen.getByRole("status")).toHaveTextContent("Move to an edge or press WASD to pan");
  });

  it("puts camera feedback ahead of the mode note", () => {
    const { rerender } = render(<Harness panStatus="idle" />);

    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    rerender(<Harness panStatus="panning" />);
    expect(screen.getByRole("status")).toHaveTextContent("Camera panning");

    rerender(<Harness panStatus="centred" />);
    expect(screen.getByRole("status")).toHaveTextContent("Camera centred");
  });
});
