import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { acornSettings, petPrices, petSupplyPrices } from "@cribbit/models";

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
        adoptPet={meadow.adoptPet}
        buyPetSupplies={meadow.buyPetSupplies}
        crib={{ ...meadow.crib, furniture, purse }}
        onOpenChange={setOpen}
        open={open}
      />
      <p data-testid="stock">{JSON.stringify(meadow.crib.petStock)}</p>
      <p data-testid="acorns">{meadow.crib.purse.acorns}</p>
      <p data-testid="pets">{JSON.stringify(meadow.crib.pets)}</p>
    </>
  );
};

const basket = () => screen.getByRole("region", { name: "Your basket" });
const adoption = () => screen.getByRole("region", { name: "Adoption" });
const aisle = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("PetShop", () => {
  it("fills a basket with aquatic plants and brings it home, paid for in acorns", async () => {
    render(<Harness />);

    expect(screen.getByRole("dialog", { name: "Pondweed & Paws" })).toBeInTheDocument();
    aisle("Aquatic plants");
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
    aisle("Aquatic plants");

    fireEvent.click(screen.getByRole("button", { name: "Add Water lily to the basket" }));

    expect(screen.getByText("That's 3 acorns more than the crib has.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check out" })).toBeDisabled();
  });

  it("says when there's no aquarium to plant in yet", () => {
    render(<Harness furniture={[]} />);
    aisle("Aquatic plants");
    fireEvent.click(screen.getByRole("button", { name: "Add Eelgrass to the basket" }));

    expect(
      screen.getByText(
        "Nowhere to plant these yet: put an aquarium in the crib from Buy mode's Tanks aisle.",
      ),
    ).toBeInTheDocument();
  });

  it("has a cat or dog of every coat to adopt, named and paid for as it comes home", async () => {
    render(<Harness />);

    expect(
      within(screen.getByRole("list", { name: "Cats & dogs" })).getAllByRole("listitem"),
    ).toHaveLength(8);
    expect(
      within(adoption()).getByText("Pick a cat or a dog off the shelves to take home."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Choose the Spotty dog" }));

    expect(screen.getByRole("button", { name: "Choose the Spotty dog" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(adoption()).getByRole("textbox", { name: "Name" })).toHaveValue("Bean");

    fireEvent.change(within(adoption()).getByRole("textbox", { name: "Name" }), {
      target: { value: "Domino" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Adopt Domino" }));

    expect(
      await screen.findByText("Domino is home! Get some dog food in from the Pet food aisle."),
    ).toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId("pets").textContent ?? "[]")).toMatchObject([
      { name: "Domino", species: "dog", coat: "spotty" },
    ]);
    expect(screen.getByTestId("acorns")).toHaveTextContent(
      String(acornSettings.starting - petPrices.dog),
    );
  });

  it("won't bring a pet home the crib can't pay for, or without a name", () => {
    render(<Harness acorns={10} />);

    fireEvent.click(screen.getByRole("button", { name: "Choose the Black cat" }));
    fireEvent.change(within(adoption()).getByRole("textbox", { name: "Name" }), {
      target: { value: " " },
    });

    expect(within(adoption()).getByText("That's 30 acorns more than the crib has.")).toBeVisible();
    expect(within(adoption()).getByText("Give it a name first.")).toBeVisible();
    expect(within(adoption()).getByRole("button", { name: "Adopt them" })).toBeDisabled();
  });

  it("sells food and toys for the pets, and says when there's nobody at home for them", async () => {
    render(<Harness />);
    aisle("Pet food");

    fireEvent.click(screen.getByRole("button", { name: "Add Tuna to the basket" }));

    expect(
      within(basket()).getByText(
        "No cat at home for these yet: adopt one from the Cats & dogs aisle.",
      ),
    ).toBeInTheDocument();

    aisle("Toys");
    fireEvent.click(screen.getByRole("button", { name: "Add Squeaky bone to the basket" }));
    fireEvent.click(screen.getByRole("button", { name: "Check out" }));

    expect(
      await screen.findByText("Brought home 2 things for the crib's creatures."),
    ).toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId("stock").textContent ?? "{}")).toEqual({
      "tuna-tin": 1,
      "squeaky-bone": 1,
    });
  });
});
