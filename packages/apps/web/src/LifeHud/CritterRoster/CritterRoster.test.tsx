import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { TooltipProvider } from "@cribbit/core/ui/components/tooltip";

import { findCritter } from "../../critters/critter";
import { sampleCritters } from "../../critters/sampleCritters";
import { CritterRoster } from "./CritterRoster";

/** Owns the selection the way the tray does. */
function Harness() {
  const [selectedId, setSelectedId] = useState(sampleCritters[0].id);

  return (
    <TooltipProvider>
      <CritterRoster
        critters={sampleCritters}
        onSelect={setSelectedId}
        selected={findCritter(sampleCritters, selectedId)}
      />
    </TooltipProvider>
  );
}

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

  it("keeps someone selected when the active portrait is pressed again", () => {
    render(<Harness />);

    const bramble = screen.getByRole("button", { name: "Bramble, done" });
    fireEvent.click(bramble);
    fireEvent.click(bramble);

    expect(bramble).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Finished the test sweep")).toBeInTheDocument();
  });
});
