import { fireEvent, render, screen, within } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { describe, expect, it } from "vitest";

import { TooltipProvider } from "@punktown/core/ui/components/tooltip";
import { startingTallies } from "@punktown/crib";

import type { HeldPiece } from "../../furniture/buyMode";
import { BuyPalette } from "./BuyPalette";

type HarnessProps = Partial<
  Pick<ComponentProps<typeof BuyPalette>, "tallies" | "out" | "topFloor">
> & {
  /** A piece picked up from the meadow, if one is in hand. */
  readonly lifted?: HeldPiece;
};

/** The palette over a crib with 120 acorns, holding what's chosen as the tray does. */
const Harness = ({ tallies = startingTallies, out = [], topFloor = 0, lifted }: HarnessProps) => {
  const [floor, setFloor] = useState(0);
  const [held, setHeld] = useState<HeldPiece | null>(lifted ?? null);

  return (
    <TooltipProvider>
      <BuyPalette
        acorns={120}
        floor={floor}
        held={held}
        onChoose={(kind) => setHeld({ kind, rotation: 0, id: null })}
        onGoToFloor={setFloor}
        onPutAway={() => setHeld(null)}
        onTurn={() => {}}
        out={out}
        tallies={tallies}
        topFloor={topFloor}
      />
    </TooltipProvider>
  );
};

const treasuresAisle = (): HTMLElement => {
  fireEvent.click(screen.getByRole("button", { name: "Treasures" }));

  return screen.getByRole("group", { name: "Treasures furniture" });
};

describe("BuyPalette", () => {
  it("stocks a kitchen aisle, from the fridge to the dining table", () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole("button", { name: "Kitchen" }));

    const aisle = screen.getByRole("group", { name: "Kitchen furniture" });

    expect(within(aisle).getByRole("button", { name: "Fridge, 45 acorns" })).toBeInTheDocument();
    expect(within(aisle).getByRole("button", { name: "Sink, 30 acorns" })).toBeInTheDocument();
    expect(
      within(aisle).getByRole("button", { name: "Dining table, 45 acorns" }),
    ).toBeInTheDocument();
    expect(within(aisle).queryByRole("button", { name: /^Bed,/ })).not.toBeInTheDocument();
  });

  it("stocks a play aisle, from the toy chest to the swimming pool, and a sofa at home", () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole("button", { name: "Play" }));

    const aisle = screen.getByRole("group", { name: "Play furniture" });

    expect(
      within(aisle).getByRole("button", { name: "Television, 40 acorns" }),
    ).toBeInTheDocument();
    expect(
      within(aisle).getByRole("button", { name: "Pool table, 50 acorns" }),
    ).toBeInTheDocument();
    expect(
      within(aisle).getByRole("button", { name: "Swimming pool, 60 acorns" }),
    ).toBeInTheDocument();
    expect(within(aisle).getByRole("button", { name: /^Toy chest,/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Home" }));

    expect(
      within(screen.getByRole("group", { name: "Home furniture" })).getByRole("button", {
        name: "Sofa, 35 acorns",
      }),
    ).toBeInTheDocument();
  });

  it("stocks a tanks aisle of aquariums and terrariums in three sizes each", () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole("button", { name: "Tanks" }));

    const aisle = within(screen.getByRole("group", { name: "Tanks furniture" }));

    for (const name of [
      "Fishbowl, 20 acorns",
      "Fish tank, 45 acorns",
      "Aquarium, 75 acorns",
      "Moss jar, 15 acorns",
      "Terrarium, 35 acorns",
      "Vivarium, 65 acorns",
    ]) {
      expect(aisle.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("shelves the treasures with how far the town has got towards each", () => {
    render(
      <Harness out={["watering-can"]} tallies={{ ...startingTallies, done: 12, stored: true }} />,
    );

    const aisle = treasuresAisle();

    expect(screen.getByRole("region", { name: "Furniture to buy" })).toHaveTextContent(
      "Work done and work looked over turn up treasures",
    );
    expect(
      within(aisle).getByRole("button", { name: "Watering can, already out in the town" }),
    ).toHaveTextContent("Out");
    expect(
      within(aisle).getByRole("button", { name: "Garden gnome, found, free to put out" }),
    ).toHaveTextContent("Found");
    expect(
      within(aisle).getByRole("button", { name: "Sundial, not found yet: 12 of 50 tasks done" }),
    ).toHaveTextContent("12/50");
    expect(
      within(aisle).getByRole("button", {
        name: "Spyglass, not found yet: 0 of 1 piece of work looked over",
      }),
    ).toHaveTextContent("0/1");
  });

  it("puts a treasure away free, back on its shelf", () => {
    render(<Harness lifted={{ kind: "garden-gnome", rotation: 0, id: "garden-gnome" }} />);

    fireEvent.click(screen.getByRole("button", { name: "Put away, back on its shelf" }));

    expect(screen.queryByRole("button", { name: /^Put away/ })).not.toBeInTheDocument();
  });

  it("goes up and down the floors of the houses once one of them has an upstairs", () => {
    const { unmount } = render(<Harness />);

    expect(screen.queryByRole("group", { name: "Floor to furnish" })).not.toBeInTheDocument();
    unmount();
    render(<Harness topFloor={2} />);

    const picker = within(screen.getByRole("group", { name: "Floor to furnish" }));
    const [up, down] = ["Up a floor", "Down a floor"].map((name) =>
      picker.getByRole("button", { name }),
    );

    expect(picker.getByText("Ground floor")).toBeInTheDocument();
    expect(down).toBeDisabled();

    fireEvent.click(up);
    expect(picker.getByText("First floor")).toBeInTheDocument();

    fireEvent.click(up);
    expect(picker.getByText("Second floor")).toBeInTheDocument();
    expect(up).toBeDisabled();

    fireEvent.click(down);
    expect(picker.getByText("First floor")).toBeInTheDocument();
  });
});
