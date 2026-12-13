import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { acornSettings } from "@cribbit/models";

import { useSampleCrib } from "../../crib/sampleCrib.test-utils";
import type { PlacedFurniture } from "../../furniture/footprint";
import { GroceryShop } from "./GroceryShop";

const piece = (kind: PlacedFurniture["kind"], id = kind): PlacedFurniture => ({
  id,
  kind,
  at: { x: 0, z: 0 },
  rotation: 0,
});

/** The shop over the sample crib, with `furniture` standing in it, already open. */
const Harness = ({ furniture }: { readonly furniture: readonly PlacedFurniture[] }) => {
  const meadow = useSampleCrib();
  const [open, setOpen] = useState(true);

  return (
    <>
      <GroceryShop
        crib={{ ...meadow.crib, furniture }}
        onOpenChange={setOpen}
        open={open}
        orderGroceries={meadow.orderGroceries}
      />
      <p data-testid="larder">{JSON.stringify(meadow.crib.larder)}</p>
      <p data-testid="acorns">{meadow.crib.purse.acorns}</p>
    </>
  );
};

const basket = () => screen.getByRole("region", { name: "Your basket" });

describe("GroceryShop", () => {
  it("fills a basket from the aisles and delivers it, paid for in acorns", async () => {
    render(<Harness furniture={[piece("fridge"), piece("pantry")]} />);

    expect(screen.getByRole("dialog", { name: "Mossbell Market" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add Carrots to the basket" }));
    fireEvent.click(screen.getByRole("button", { name: "One more Carrots" }));
    fireEvent.click(screen.getByRole("button", { name: "Dairy & eggs" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Eggs to the basket" }));

    expect(within(basket()).getByText("2 × Carrots")).toBeInTheDocument();
    expect(within(basket()).getByText("1 × Eggs")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Check out" }));

    expect(
      await screen.findByText("Delivered! 3 groceries put away in the fridge."),
    ).toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId("larder").textContent ?? "{}")).toEqual({
      carrot: 2,
      eggs: 1,
    });
    expect(screen.getByTestId("acorns")).toHaveTextContent(`${acornSettings.starting - 4}`);
    expect(within(basket()).getByText(/Nothing in it yet/)).toBeInTheDocument();
  });

  it("won't check out food the crib has nowhere to keep", () => {
    render(<Harness furniture={[piece("pantry")]} />);

    fireEvent.click(screen.getByRole("button", { name: "Add Carrots to the basket" }));

    expect(
      within(basket()).getByText("Nothing to keep things cold in: put a fridge in the crib first."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check out" })).toBeDisabled();
  });

  it("won't check out more than the crib's acorns cover", () => {
    render(<Harness furniture={[piece("fridge")]} />);

    fireEvent.click(screen.getByRole("button", { name: "Meat & fish" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Chicken to the basket" }));

    for (let more = 1; more < 31; more += 1) {
      fireEvent.click(screen.getByRole("button", { name: "One more Chicken" }));
    }

    expect(within(basket()).getByText(/more than the crib has\./)).toBeInTheDocument();
    expect(
      within(basket()).getByText("1 thing more than the fridge has room for."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check out" })).toBeDisabled();
  });
});
