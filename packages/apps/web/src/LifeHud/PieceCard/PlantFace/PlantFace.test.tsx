import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { faceRow } from "../faceRow.test-utils";
import { PlantFace } from "./PlantFace";

const face = (value: string | null) => (
  <PlantFace askers={[]} onAsk={vi.fn()} row={faceRow("How it's growing", value)} />
);

describe("PlantFace", () => {
  it.each([
    ["92", "92 of 100, flowering"],
    ["55", "55 of 100, growing"],
    ["20", "20 of 100, wilting"],
  ])("marks a level of %s on its stake", (value, says) => {
    render(face(value));

    const stake = screen.getByRole("meter", { name: "How it's growing" });

    expect(stake).toHaveAttribute("aria-valuenow", value);
    expect(stake).toHaveAttribute("aria-valuetext", says);
  });

  it("says it isn't wired up yet, and what it's for", () => {
    render(face(null));

    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "Not wired up yet");
    expect(screen.getByText("Not wired up yet. Wire it up to something.")).toBeInTheDocument();
  });
});
