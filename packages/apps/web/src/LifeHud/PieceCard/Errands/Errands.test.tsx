import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { FurnitureKind } from "@punktown/models";

import type { OpenCrib } from "../../../crib/cribSnapshot";
import { householdAt } from "../../../crib/householdAt";
import { useSampleCrib } from "../../../crib/sampleCrib.test-utils";
import { Errands } from "./Errands";

const Harness = ({
  kind,
  onSend,
  using = [],
}: {
  readonly kind: FurnitureKind;
  readonly onSend?: OpenCrib["sendCritter"];
  readonly using?: readonly string[];
}) => {
  const { crib, sendCritter } = useSampleCrib();
  const { minute } = crib.clock;

  return (
    <Errands
      household={householdAt(crib, minute)}
      kind={kind}
      minute={minute}
      onSend={onSend ?? sendCritter}
      pieceId="piece-1"
      sender="pip"
      using={using}
    />
  );
};

describe("Errands", () => {
  it("sends the critter picked last to watch the television, and says it's on its way", async () => {
    render(<Harness kind="tv" />);

    expect(screen.getByText("Pip comes over once it's free.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Watch" }));

    expect(await screen.findByText("Pip is on the way.")).toBeInTheDocument();
  });

  it("says a critter already at the piece of its own accord is here", () => {
    render(<Harness kind="tv" using={["pip"]} />);

    expect(screen.getByText("Pip is here now.")).toBeInTheDocument();
  });

  it("sends whoever is picked instead, to prepare food from the fridge", async () => {
    const onSend = vi.fn(async () => {});

    render(<Harness kind="fridge" onSend={onSend} />);

    fireEvent.click(screen.getByRole("button", { name: "Clover" }));

    expect(screen.getByRole("group", { name: "What Clover does here" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Prepare food" }));

    expect(onSend).toHaveBeenCalledWith("clover", "piece-1", "meal");
  });

  it("says so when the crib turns the send down", async () => {
    render(
      <Harness kind="pool-table" onSend={vi.fn(async () => Promise.reject(new Error("no")))} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Play" }));

    expect(await screen.findByText("Pip couldn't be sent. Try again?")).toBeInTheDocument();
  });

  it("has nothing to send a critter to a piece for work for", () => {
    render(<Harness kind="bookshelf" />);

    expect(screen.queryByRole("group", { name: "Who goes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
