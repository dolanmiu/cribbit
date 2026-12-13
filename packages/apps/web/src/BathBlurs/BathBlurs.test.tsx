import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BathBlurs } from "./BathBlurs";

describe("BathBlurs", () => {
  it("has a hidden blur ready for each critter, which the meadow can find", () => {
    const blurs = new Map<string, HTMLElement>();
    const { rerender } = render(
      <BathBlurs blurs={blurs} critters={[{ id: "pip" }, { id: "clover" }]} />,
    );

    expect([...blurs.keys()]).toEqual(["pip", "clover"]);
    expect([...blurs.values()].every((blur) => blur.dataset.shown === "false")).toBe(true);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByRole("list", { hidden: true })).toHaveAttribute("aria-hidden", "true");

    rerender(<BathBlurs blurs={blurs} critters={[{ id: "pip" }]} />);

    expect([...blurs.keys()]).toEqual(["pip"]);
  });
});
