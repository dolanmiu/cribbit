import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { findCritter } from "../../../critters/critter";
import { sampleCritters } from "../../../critters/sampleCritters";
import { NeedsPanel } from "./NeedsPanel";

describe("NeedsPanel", () => {
  it("gives every need of the critter a labelled bar", () => {
    render(<NeedsPanel critter={findCritter(sampleCritters, "pip")} />);

    expect(screen.getByText("Content")).toBeInTheDocument();

    const meters = screen.getAllByRole("meter");
    expect(meters.map((meter) => meter.getAttribute("aria-valuenow"))).toEqual([
      "64",
      "41",
      "72",
      "58",
      "80",
      "66",
    ]);
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveAttribute("aria-valuetext", "41%");
    expect(screen.queryByText(/refilling/)).not.toBeInTheDocument();
  });

  it("says what a critter is doing about a need and marks that bar as refilling", () => {
    render(<NeedsPanel critter={findCritter(sampleCritters, "bramble")} />);

    expect(screen.getByText("Having a snack")).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Hunger" })).toHaveAttribute(
      "aria-valuetext",
      "27%, running low, refilling",
    );
    expect(screen.getByRole("meter", { name: "Comfort" })).toHaveAttribute("aria-valuetext", "90%");
  });
});
