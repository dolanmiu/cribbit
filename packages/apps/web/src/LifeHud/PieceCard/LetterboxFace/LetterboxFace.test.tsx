import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { faceRow } from "../faceRow.test-utils";
import { LetterboxFace } from "./LetterboxFace";

const face = (value: string | null) => (
  <LetterboxFace askers={[]} onAsk={vi.fn()} row={faceRow("Letters waiting", value)} />
);

describe("LetterboxFace", () => {
  it.each([
    ["3", "3 letters waiting"],
    ["1", "1 letter waiting"],
    ["0", "No letters waiting"],
  ])("counts the letters when it holds %s", (value, says) => {
    render(face(value));

    expect(screen.getByText(says)).toBeInTheDocument();
  });

  it("says it isn't wired up yet, and what it's for", () => {
    render(face(null));

    expect(screen.getByText("Not wired up yet")).toBeInTheDocument();
    expect(screen.getByText("Wire it up to something")).toBeInTheDocument();
  });
});
