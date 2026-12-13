import { useId, useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import {
  type PetStock,
  petSupplySpecs,
  plantLines,
  plantRoomOf,
  type StoredPlanting,
} from "@cribbit/crib";
import type { AquaticPlantKind, FurnitureKind } from "@cribbit/models";

import type { OpenCrib } from "../../../crib/cribSnapshot";
import { PetSupplyIcon } from "../../PetSupplyIcon";

import "./planting.css";

type PlantingProps = {
  readonly pieceId: string;
  readonly kind: FurnitureKind;
  /** What grows in the tank, or `null` while nothing has been planted. */
  readonly planting: StoredPlanting | null;
  /** What the crib has from the pet shop, to plant from. */
  readonly stock: PetStock;
  readonly onPlant: OpenCrib["plant"];
  readonly onTakeOut: OpenCrib["takeOutPlant"];
  /** Opens the pet shop, for plants the crib hasn't got. */
  readonly onShop: () => void;
};

/** How planting has gone: not tried, on its way to the crib, or turned down. */
type Moving = "idle" | "moving" | "failed";

/** One plant in a list: its glyph, its name, how many, and the button that moves one. */
const PlantRow = ({
  plant,
  count,
  counted,
  action,
  disabled,
  onMove,
}: {
  readonly plant: AquaticPlantKind;
  readonly count: number;
  /** How the count reads: "×2", "2 at home". */
  readonly counted: string | null;
  readonly action: string;
  readonly disabled: boolean;
  readonly onMove: () => void;
}) => {
  const { name } = petSupplySpecs[plant];

  return (
    <li className="planting__item" data-count={count}>
      <span className="planting__glyph">
        <PetSupplyIcon kind={plant} />
      </span>
      <span className="planting__name">{name}</span>
      <span className="planting__count">{counted}</span>
      <Button
        aria-label={`${action} ${name}`}
        className="planting__move"
        disabled={disabled}
        onClick={onMove}
        size="sm"
        variant="outline"
      >
        {action}
      </Button>
    </li>
  );
};

/**
 * What grows in an aquarium, on its card: each plant in it with a button to
 * take one out, each plant waiting at home with a button to plant it, how
 * many spots the tank has left, and the way to the pet shop for more. A
 * plant taken out goes back home, to go in another tank.
 */
export const Planting = ({
  pieceId,
  kind,
  planting,
  stock,
  onPlant,
  onTakeOut,
  onShop,
}: PlantingProps) => {
  const [moving, setMoving] = useState<Moving>("idle");
  const titleId = useId();
  const room = plantRoomOf(kind);
  const growing = plantLines(planting?.plants ?? {});
  const atHome = plantLines(stock);
  const planted = growing.reduce((sum, { count }) => sum + count, 0);
  const full = planted >= room;

  const move = (write: OpenCrib["plant"], plant: AquaticPlantKind) => {
    setMoving("moving");
    write(pieceId, plant).then(
      () => setMoving("idle"),
      () => setMoving("failed"),
    );
  };

  const note =
    moving === "failed"
      ? "That didn't take. Try again?"
      : atHome.length === 0
        ? "No plants at home: the pet shop sells them."
        : full
          ? "It's full: take a plant out to make room."
          : "A plant taken out goes back home, for another tank.";

  return (
    <section aria-labelledby={titleId} className="planting">
      <header className="planting__head">
        <h3 className="planting__title" id={titleId}>
          Plants
        </h3>
        <span className="planting__room">
          {planted} of {room} spots
        </span>
      </header>
      {growing.length === 0 ? (
        <p className="planting__empty">Nothing growing yet.</p>
      ) : (
        <ul aria-label="Growing" className="planting__list">
          {growing.map(({ kind: plant, count }) => (
            <PlantRow
              action="Take out"
              count={count}
              counted={count > 1 ? `×${count}` : null}
              disabled={moving === "moving"}
              key={plant}
              onMove={() => move(onTakeOut, plant)}
              plant={plant}
            />
          ))}
        </ul>
      )}
      {atHome.length > 0 && (
        <ul aria-label="Ready to plant" className="planting__list" data-home="">
          {atHome.map(({ kind: plant, count }) => (
            <PlantRow
              action="Plant"
              count={count}
              counted={`${count} at home`}
              disabled={full || moving === "moving"}
              key={plant}
              onMove={() => move(onPlant, plant)}
              plant={plant}
            />
          ))}
        </ul>
      )}
      <footer className="planting__foot">
        <p aria-live="polite" className="planting__note">
          {note}
        </p>
        <Button className="planting__shop" onClick={onShop} size="sm" variant="outline">
          Buy plants
        </Button>
      </footer>
    </section>
  );
};
