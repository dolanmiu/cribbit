import { fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect } from "react";
import { describe, expect, it, vi } from "vitest";

import { type PetBasket, plantingOf } from "@punktown/crib";
import type { FurnitureKind } from "@punktown/models";

import { useSampleCrib } from "../../../crib/sampleCrib.test-utils";
import { Planting } from "./Planting";

/** An aquarium's plants over the sample crib, which has bought `stocked` from the pet shop. */
const Harness = ({
  kind = "fishbowl",
  stocked,
  onShop = vi.fn(),
  failing = false,
}: {
  kind?: FurnitureKind;
  stocked: PetBasket;
  onShop?: () => void;
  failing?: boolean;
}) => {
  const meadow = useSampleCrib();
  const { buyPetSupplies } = meadow;

  useEffect(() => {
    void buyPetSupplies(stocked);
    // Bought once, as the crib would have before the card opened.
  }, []);

  return (
    <Planting
      kind={kind}
      onPlant={failing ? async () => Promise.reject(new Error("denied")) : meadow.plant}
      onShop={onShop}
      onTakeOut={meadow.takeOutPlant}
      pieceId="bowl-1"
      planting={plantingOf(meadow.crib.plantings, "bowl-1")}
      stock={meadow.crib.petStock}
    />
  );
};

describe("Planting", () => {
  it("plants what's at home in the tank, and takes it back out", async () => {
    render(<Harness stocked={{ eelgrass: 2 }} />);

    expect(screen.getByText("Nothing growing yet.")).toBeInTheDocument();
    expect(screen.getByText("0 of 2 spots")).toBeInTheDocument();

    fireEvent.click(await screen.findByRole("button", { name: "Plant Eelgrass" }));

    const growing = await screen.findByRole("list", { name: "Growing" });

    expect(within(growing).getByText("Eelgrass")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 spots")).toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Ready to plant" })).getByText("1 at home"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Take out Eelgrass" }));

    expect(await screen.findByText("Nothing growing yet.")).toBeInTheDocument();
    expect(screen.getByText("2 at home")).toBeInTheDocument();
  });

  it("stops planting once the tank is full", async () => {
    render(<Harness stocked={{ "moss-ball": 3 }} />);

    fireEvent.click(await screen.findByRole("button", { name: "Plant Moss ball" }));
    fireEvent.click(await screen.findByRole("button", { name: "Plant Moss ball" }));

    expect(await screen.findByText("2 of 2 spots")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Plant Moss ball" })).toBeDisabled();
    expect(screen.getByText("It's full: take a plant out to make room.")).toBeInTheDocument();
  });

  it("sends someone with nothing to plant to the pet shop", async () => {
    const onShop = vi.fn();

    render(<Harness kind="aquarium" onShop={onShop} stocked={{}} />);

    expect(screen.getByText("0 of 7 spots")).toBeInTheDocument();
    expect(screen.getByText("No plants at home: the pet shop sells them.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Buy plants" }));

    expect(onShop).toHaveBeenCalledOnce();
  });

  it("says when planting didn't take", async () => {
    render(<Harness failing stocked={{ hornwort: 1 }} />);

    fireEvent.click(await screen.findByRole("button", { name: "Plant Hornwort" }));

    expect(await screen.findByText("That didn't take. Try again?")).toBeInTheDocument();
  });
});
