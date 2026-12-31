import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { tankCareLasts } from "@punktown/crib";

import { TankFace } from "./TankFace";

const day = 24 * 60;

describe("TankFace", () => {
  it("reads how well an aquarium is kept, each care falling at its own pace", () => {
    render(
      <TankFace
        habitat="aquarium"
        kind="fish-tank"
        minute={1000 + tankCareLasts.aquarium.tend * 0.9}
        plants={[]}
        onKeep={vi.fn()}
        pieceId="tank-1"
        tank={{ furnitureId: "tank-1", tendedAt: 1000, cleanedAt: 1000 }}
      />,
    );

    expect(screen.getByRole("meter", { name: "Fed" })).toHaveAttribute(
      "aria-valuetext",
      "Hungry, 10%",
    );
    expect(screen.getByRole("meter", { name: "Water" })).toHaveAttribute(
      "aria-valuetext",
      "Sparkling, 61%",
    );
  });

  it("feeds the fish, holding the buttons while it's on its way", () => {
    const onKeep = vi.fn(async () => {});

    render(
      <TankFace
        habitat="aquarium"
        kind="aquarium"
        minute={500}
        plants={[]}
        onKeep={onKeep}
        pieceId="tank-1"
        tank={null}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Feed the fish" }));

    expect(onKeep).toHaveBeenCalledWith("tank-1", "tend");
    expect(screen.getByRole("button", { name: "Clean the tank" })).toBeDisabled();
  });

  it("mists a terrarium and wipes its glass, and says when it was just misted", async () => {
    const onKeep = vi.fn(async () => {});

    render(
      <TankFace
        habitat="terrarium"
        kind="vivarium"
        minute={2 * day + 5}
        plants={[]}
        onKeep={onKeep}
        pieceId="viv"
        tank={{ furnitureId: "viv", tendedAt: 2 * day, cleanedAt: 0 }}
      />,
    );

    expect(screen.getByRole("meter", { name: "Damp" })).toHaveAttribute(
      "aria-valuetext",
      "Dewy, 100%",
    );
    expect(screen.getByText("Misted just now: the leaves are dewy.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Wipe the glass" }));

    expect(onKeep).toHaveBeenCalledWith("viv", "clean");
    expect(await screen.findByRole("button", { name: "Mist the plants" })).toBeEnabled();
  });

  it("says so when keeping it didn't take", async () => {
    render(
      <TankFace
        habitat="terrarium"
        kind="moss-jar"
        minute={10}
        plants={[]}
        onKeep={vi.fn(async () => Promise.reject(new Error("refused")))}
        pieceId="jar"
        tank={null}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Mist the plants" }));

    expect(await screen.findByText("That didn't take. Try again?")).toBeInTheDocument();
  });
});
