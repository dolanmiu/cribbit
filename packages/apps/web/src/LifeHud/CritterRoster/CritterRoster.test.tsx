import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@punktown/core/ui/components/tooltip";
import type { StoredHire } from "@punktown/crib";

import { sampleHire } from "../../crib/sampleHires.test-utils";
import { findCritter, type Household } from "../../critters/critter";
import { sampleCritters } from "../../critters/sampleCritters";
import { CritterRoster } from "./CritterRoster";
import { headsFirst, teamHeads } from "./teamHeads";

/** Owns the selection the way the tray does. */
const Harness = ({
  critters = sampleCritters,
  hires = [],
}: {
  critters?: Household;
  hires?: readonly StoredHire[];
}) => {
  const heads = teamHeads(critters, hires);
  const [selectedId, setSelectedId] = useState(critters[0].id);

  return (
    <TooltipProvider>
      <CritterRoster
        critters={headsFirst(critters, heads)}
        heads={heads}
        onSelect={setSelectedId}
        selected={findCritter(critters, selectedId)}
      />
    </TooltipProvider>
  );
};

describe("CritterRoster", () => {
  it("shows the first critter's task until another portrait is picked", () => {
    render(<Harness />);

    expect(screen.getByRole("group", { name: "Critters" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pip, working" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Tidying up the README")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clover, needs you" }));

    expect(screen.getByText("Clover")).toBeInTheDocument();
    expect(screen.getByText("Needs you")).toBeInTheDocument();
    expect(screen.getByText("Waiting on your review")).toBeInTheDocument();
    expect(screen.queryByText("Tidying up the README")).not.toBeInTheDocument();
  });

  it("chooses the critter already chosen again, for the view to go back to it", () => {
    const onSelect = vi.fn();

    render(
      <TooltipProvider>
        <CritterRoster
          critters={sampleCritters}
          heads={new Map()}
          onSelect={onSelect}
          selected={sampleCritters[0]}
        />
      </TooltipProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Pip, working" }));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(sampleCritters[0].id);
    expect(screen.getByRole("button", { name: "Pip, working" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("says what a working critter's agent is doing, when it says", () => {
    const [pip, ...rest] = sampleCritters;

    render(<Harness critters={[{ ...pip, activity: "running" }, ...rest]} />);

    expect(screen.getByRole("button", { name: "Pip, running a command" })).toBeInTheDocument();
    expect(screen.getByText("Running a command")).toBeInTheDocument();
  });

  it("names a need a critter is running low on and has not seen to yet", () => {
    const [pip, ...rest] = sampleCritters;
    const sleepyPip = {
      ...pip,
      needs: { ...pip.needs, levels: { ...pip.needs.levels, energy: 24 } },
    };

    render(<Harness critters={[sleepyPip, ...rest]} />);

    expect(
      screen.getByRole("button", { name: "Pip, working, getting sleepy" }),
    ).toBeInTheDocument();
    // Bramble's hunger is low too, but she is already off having a snack.
    expect(screen.getByRole("button", { name: "Bramble, done" })).toBeInTheDocument();
  });

  it("keeps someone selected when the active portrait is pressed again", () => {
    render(<Harness />);

    const bramble = screen.getByRole("button", { name: "Bramble, done" });
    fireEvent.click(bramble);
    fireEvent.click(bramble);

    expect(bramble).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Finished the test sweep")).toBeInTheDocument();
  });

  it("puts whoever heads a team first, and says how many work under it", () => {
    render(<Harness hires={[sampleHire("clover", "bramble"), sampleHire("bramble", "pip")]} />);

    expect(
      screen.getAllByRole("button").map((portrait) => portrait.getAttribute("aria-label")),
    ).toEqual(["Clover, heads a team of 2, needs you", "Pip, working", "Bramble, done"]);
  });
});
