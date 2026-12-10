import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Purse } from "./Purse";

/** The tally as a reader hears it: the count and the word, whatever floats beside them. */
const tallyOf = (said: string) =>
  screen.getByText(
    (_text, element) =>
      element?.tagName === "P" && element.textContent?.replace(/\+\d+$/, "") === said,
  );

describe("Purse", () => {
  it("counts the crib's acorns, and floats up what each rise brought", () => {
    const { rerender } = render(<Purse acorns={120} />);

    expect(tallyOf("120 acorns")).toBeInTheDocument();
    expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();

    rerender(<Purse acorns={130} />);

    expect(tallyOf("130 acorns")).toBeInTheDocument();
    expect(screen.getByText("+10")).toHaveAttribute("aria-hidden", "true");

    rerender(<Purse acorns={100} />);

    expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();

    rerender(<Purse acorns={1} />);

    expect(tallyOf("1 acorn")).toBeInTheDocument();
  });
});
