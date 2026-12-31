import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { StoredPet } from "@punktown/crib";

import { PetCard } from "./PetCard";

const bean: StoredPet = {
  id: "bean",
  name: "Bean",
  species: "dog",
  coat: "golden",
  adoptedAt: 0,
  fedAt: 0,
  ate: "dog-kibble",
};

const hour = 60;

/** Bean's card at `minute`, with `petStock` at home. */
const renderCard = (minute: number, petStock = {}) => {
  const handlers = { onRename: vi.fn(async () => {}), onPetShop: vi.fn(), onClose: vi.fn() };

  render(<PetCard minute={minute} pet={bean} petStock={petStock} {...handlers} />);

  return handlers;
};

describe("PetCard", () => {
  it("says who the pet is, what it's up to, and how fed and happy it is", () => {
    renderCard(5);

    expect(screen.getByRole("region", { name: "Bean" })).toHaveTextContent("Golden dog");
    expect(screen.getByText("Eating dog kibble.")).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Fed" })).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByRole("meter", { name: "Play" })).toHaveAttribute(
      "aria-valuetext",
      "100%, happy",
    );
  });

  it("goes hungry and bored with nothing in for it, and sends you to the pet shop", () => {
    const { onPetShop } = renderCard(14 * hour);

    expect(screen.getByText("Sitting by an empty bowl.")).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Fed" })).toHaveAttribute(
      "aria-valuetext",
      "30%, peckish",
    );
    expect(screen.getByText("No food in for Bean.")).toBeInTheDocument();
    expect(screen.getByText("No toys of its own yet.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Visit the pet shop" }));

    expect(onPetShop).toHaveBeenCalledOnce();
  });

  it("counts the meals in for it and names its toys", () => {
    renderCard(3 * hour, { "beef-tin": 2, "dog-kibble": 1, "tennis-ball": 1, "yarn-ball": 1 });

    expect(screen.getByText("3 meals in for Bean.")).toBeInTheDocument();
    expect(screen.getByText("Plays with: Tennis ball.")).toBeInTheDocument();
  });

  it("takes a new name", () => {
    const { onRename } = renderCard(5);

    fireEvent.click(screen.getByRole("button", { name: "Rename Bean" }));
    fireEvent.change(screen.getByRole("textbox", { name: "A new name for Bean" }), {
      target: { value: "Biscuit" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onRename).toHaveBeenCalledWith("bean", "Biscuit");
    expect(screen.getByRole("button", { name: "Rename Bean" })).toBeInTheDocument();
  });
});
