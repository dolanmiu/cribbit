import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { TooltipProvider } from "@punktown/core/ui/components/tooltip";

import type { ClockSpeed } from "../../meadowLife/meadowLife";
import { PlayPause } from "./PlayPause";

const Harness = () => {
  const [speed, setSpeed] = useState<ClockSpeed>("play");

  return (
    <TooltipProvider>
      <PlayPause onSpeedChange={setSpeed} speed={speed} />
    </TooltipProvider>
  );
};

describe("PlayPause", () => {
  it("offers only pause and play, with no day or time to read", () => {
    render(<Harness />);

    const speeds = screen.getByRole("group", { name: "Pause or play the meadow" });

    expect(speeds).toHaveTextContent("");
    expect(
      screen.getAllByRole("button").map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Pause", "Play"]);
    expect(screen.queryByText(/Day \d/)).not.toBeInTheDocument();
  });

  it("pauses and plays, and stays paused when pause is pressed twice", () => {
    render(<Harness />);

    const pause = screen.getByRole("button", { name: "Pause" });
    const play = screen.getByRole("button", { name: "Play" });

    expect(play).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(pause);
    fireEvent.click(pause);
    expect(pause).toHaveAttribute("aria-pressed", "true");
    expect(play).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(play);
    expect(play).toHaveAttribute("aria-pressed", "true");
  });
});
