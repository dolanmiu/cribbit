import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { acornSettings, petSupplyPrices } from "@cribbit/models";

import { useSampleCrib } from "../../crib/sampleCrib.test-utils";
import type { PlacedFurniture } from "../../furniture/footprint";
import { PetShop } from "./PetShop";

const tank: PlacedFurniture = { id: "tank-1", kind: "fish-tank", at: { x: 0, z: 0 }, rotation: 0 };

/** The pet shop over the sample crib, with `furniture` standing in it, already open. */
const Harness = ({
  furniture = [tank],
  acorns,
}: {
  readonly furniture?: readonly PlacedFurniture[];
  readonly acorns?: number;
}) => {
  const meadow = useSampleCrib();
  const [open, setOpen] = useState(true);
  const purse = acorns === undefined ? meadow.crib.purse : { acorns, stored: true };

  return (
    <>
      <PetShop
        buyPetSupplies={meadow.buyPetSupplies}
        crib={{ ...meadow.crib, furniture, purse }}
        onOpenChange={setOpen}
        open={open}
      />
      <p data-testid="stock">{JSON.stringify(meadow.crib.petStock)}</p>
      <p data-testid="acorns">{meadow.crib.purse.acorns}</p>
    </>
  );
};

const basket = () => screen.getByRole("region", { name: "Your basket" });

describe("PetShop", () => {
  it("fills a basket with aquatic plants and brings it home, paid for in acorns", async () => {
    render(<Harness />);

    expect(screen.getByRole("dialog", { name: "Pondweed & Paws" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Aquatic plants" })).getAllByRole("listitem"),
    ).toHaveLength(7);

    fireEvent.click(screen.getByRole("button", { name: "Add Eelgrass to the basket" }));
    fireEvent.click(screen.getByRole("button", { name: "One more Eelgrass" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Water lily to the basket" }));

    expect(within(basket()).getByText("2 × Eelgrass")).toBeInTheDocument();
    expect(within(basket()).getByText("1 × Water lily")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Check out" }));

    expect(
      await screen.findByText("Brought home 3 plants: plant them from an aquarium's card."),
    ).toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId("stock").textContent ?? "{}")).toEqual({
      eelgrass: 2,
      "water-lily": 1,
    });
    expect(screen.getByTestId("acorns")).toHaveTextContent(
      String(acornSettings.starting - 2 * petSupplyPrices.eelgrass - petSupplyPrices["water-lily"]),
    );
    expect(
      within(basket()).getByText("Nothing in it yet. Pick something off the shelves."),
    ).toBeInTheDocument();
    expect(screen.getByText("2 at home")).toBeInTheDocument();
  });

  it("won't check out a basket the crib can't pay for", () => {
    render(<Harness acorns={5} />);

    fireEvent.click(screen.getByRole("button", { name: "Add Water lily to the basket" }));

    expect(screen.getByText("That's 3 acorns more than the crib has.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check out" })).toBeDisabled();
  });

  it("says when there's no aquarium to plant in yet", () => {
    render(<Harness furniture={[]} />);

    expect(
      screen.getByText(
        "Nowhere to plant these yet: put an aquarium in the crib from Buy mode's Tanks aisle.",
      ),
    ).toBeInTheDocument();
  });
});
