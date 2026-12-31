import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { StoredConsult } from "@punktown/crib";
import { consultSettings } from "@punktown/models";

import { sampleCrib } from "../../../crib/sampleCrib.test-utils";
import { ConsultNote } from "./ConsultNote";

const [pip, bramble, clover] = ["Pip", "Bramble", "Clover"].map((name) => {
  const found = sampleCrib().critters.find((critter) => critter.name === name);

  if (found === undefined) {
    throw new Error(`The sample crib has no ${name}`);
  }

  return found.id;
});

const consult = (overrides: Partial<StoredConsult> = {}): StoredConsult => ({
  askId: "ask-1",
  from: pip,
  to: bramble,
  question: "When is the boiler due?",
  answer: "In March.",
  over: true,
  askedAtMs: Date.now(),
  updatedAtMs: Date.now(),
  ...overrides,
});

const show = (critterId: string, ...consults: readonly StoredConsult[]) =>
  render(<ConsultNote crib={{ ...sampleCrib(), consults }} critterId={critterId} />);

describe("ConsultNote", () => {
  it("tells the whole of what was said, on the card of whichever of the two is open", () => {
    const answer = `In March. ${"It takes an hour. ".repeat(40)}`.trim();
    const { unmount } = show(pip, consult({ answer }));

    expect(screen.getByRole("region", { name: "Asked Bramble" })).toHaveTextContent(
      "When is the boiler due?",
    );
    expect(screen.getByRole("region", { name: "What Bramble said" })).toHaveTextContent(answer);
    unmount();

    show(bramble, consult({ answer }));
    expect(screen.getByRole("region", { name: "Pip asked" })).toHaveTextContent(answer);
  });

  it("says while it's being thought about, and when it came to nothing", () => {
    const { unmount } = show(pip, consult({ answer: null, over: false }));

    expect(screen.getByText("Bramble is thinking about it.")).toBeInTheDocument();
    unmount();

    const longAgo = Date.now() - consultSettings.answerWithinSeconds * 1000 - 1;

    show(pip, consult({ answer: null, over: false, askedAtMs: longAgo }));
    expect(screen.getByText("Bramble didn't answer.")).toBeInTheDocument();
  });

  it("goes by the latest, and lets an old one go", () => {
    const { container, unmount } = show(clover, consult());

    expect(container).toBeEmptyDOMElement();
    unmount();

    show(
      bramble,
      consult({ askedAtMs: Date.now() - 1000 }),
      consult({ askId: "ask-2", from: clover, question: "Is the gas paid?" }),
    );
    expect(screen.getByRole("region", { name: "Clover asked" })).toHaveTextContent(
      "Is the gas paid?",
    );
    expect(screen.queryByText("When is the boiler due?")).not.toBeInTheDocument();
  });

  it("lets one go after an hour", () => {
    const { container } = show(pip, consult({ askedAtMs: Date.now() - 61 * 60_000 }));

    expect(container).toBeEmptyDOMElement();
  });
});
