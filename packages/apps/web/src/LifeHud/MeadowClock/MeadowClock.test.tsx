import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runnerTimings } from "@cribbit/models";

import { useSampleCrib } from "../../crib/sampleCrib.test-utils";
import { useMeadowLife } from "../../meadowLife/useMeadowLife";
import { MeadowClock } from "./MeadowClock";

/** Runs the clock on the meadow's own time, as the tray does. */
function Harness({ kept = true }: { kept?: boolean }) {
  const { crib, setClock } = useSampleCrib(kept);
  const life = useMeadowLife(crib, setClock);

  return <MeadowClock minute={life.minute} onSpeedChange={life.setSpeed} speed={life.speed} />;
}

function advanceMinutes(minutes: number, millisecondsPerMinute: number) {
  act(() => {
    vi.advanceTimersByTime(minutes * millisecondsPerMinute);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("MeadowClock", () => {
  it("keeps meadow time at the chosen speed", () => {
    render(<Harness />);

    expect(screen.getByText("Day 1 · 9:40 am")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Play" })).toHaveAttribute("aria-pressed", "true");

    advanceMinutes(1, 1000);
    expect(screen.getByText("Day 1 · 9:41 am")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Fast forward" }));
    advanceMinutes(2, 250);
    expect(screen.getByText("Day 1 · 9:43 am")).toBeInTheDocument();
  });

  it("stops a while after nobody is left running the crib", () => {
    render(<Harness kept={false} />);

    advanceMinutes(24 * 60, 1000);

    // At play, each real second is a meadow minute, so the two-minute lapse is two hours.
    expect(runnerTimings.clockLapseSeconds).toBe(120);
    expect(screen.getByText("Day 1 · 11:40 am")).toBeInTheDocument();
  });

  it("stops while paused, even when pause is pressed twice", () => {
    render(<Harness />);

    const pause = screen.getByRole("button", { name: "Pause" });
    fireEvent.click(pause);
    fireEvent.click(pause);
    advanceMinutes(30, 1000);

    expect(pause).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Day 1 · 9:40 am")).toBeInTheDocument();
  });

  it("runs through the evening into the next day", () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole("button", { name: "Fast forward" }));
    advanceMinutes(9 * 60 + 20, 250);
    expect(screen.getByText("Day 1 · 7:00 pm")).toBeInTheDocument();

    advanceMinutes(5 * 60, 250);
    expect(screen.getByText("Day 2 · 12:00 am")).toBeInTheDocument();
  });
});
