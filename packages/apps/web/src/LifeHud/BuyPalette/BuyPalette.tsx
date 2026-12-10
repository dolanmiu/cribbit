import { useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";
import { type CatalogueAisle, furnitureSpecs } from "@cribbit/crib";
import {
  acornSettings,
  type FurnitureKind,
  furnitureKinds,
  furniturePrices,
} from "@cribbit/models";

import type { HeldPiece } from "../../furniture/buyMode";
import { AcornIcon } from "../HudIcon";
import { FurnitureIcon } from "./FurnitureIcon";

import "./buyPalette.css";

/** The catalogue's aisles, in the order a household fills its crib: work first, then home, then garden. */
const aisles: readonly { readonly value: CatalogueAisle; readonly label: string }[] = [
  { value: "work", label: "Work" },
  { value: "home", label: "Home" },
  { value: "garden", label: "Garden" },
];

type BuyPaletteProps = {
  /** What the crib holds to pay with. */
  readonly acorns: number;
  readonly held: HeldPiece | null;
  readonly onChoose: (kind: FurnitureKind) => void;
  readonly onTurn: () => void;
  readonly onPutAway: () => void;
};

/**
 * The catalogue, raised out of the tray while Buy is the mode, as the build tools
 * are in Build: one aisle of the catalogue at a time with what each piece costs,
 * and what to do with the piece in hand. Pressing a piece again puts it back on
 * the shelf. A piece the crib can't pay for yet still comes off the shelf, as
 * one that won't fit somewhere still can, and the tray says how many acorns it
 * needs, so nothing about the catalogue is hidden behind a greyed-out button.
 */
export const BuyPalette = ({ acorns, held, onChoose, onTurn, onPutAway }: BuyPaletteProps) => {
  const [aisle, setAisle] = useState<CatalogueAisle>("work");
  const chosen = held !== null && held.id === null ? held.kind : null;
  const stocked = furnitureKinds.filter((kind) => furnitureSpecs[kind].aisle === aisle);

  const handleAisleChange = (value: string[]) => {
    const next = aisles.find((option) => option.value === value[0]);

    if (next) {
      setAisle(next.value);
    }
  };

  const handlePieceChange = (value: string[]) => {
    const kind = furnitureKinds.find((each) => each === value[0]);

    if (kind) {
      onChoose(kind);
    } else {
      onPutAway();
    }
  };

  return (
    <section aria-label="Furniture to buy" className="buy-palette">
      <div className="buy-palette__top">
        <ToggleGroup
          aria-label="Aisles"
          className="buy-palette__aisles"
          onValueChange={handleAisleChange}
          value={[aisle]}
        >
          {aisles.map(({ value, label }) => (
            <ToggleGroupItem className="buy-palette__aisle" key={value} value={value}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="buy-palette__earning">Each task done earns {acornSettings.perTask} acorns</p>
      </div>

      <ToggleGroup
        aria-label={`${aisles.find(({ value }) => value === aisle)?.label} furniture`}
        className="buy-palette__pieces"
        onValueChange={handlePieceChange}
        value={chosen === null ? [] : [chosen]}
      >
        {stocked.map((kind) => {
          const { name, blurb } = furnitureSpecs[kind];
          const price = furniturePrices[kind];
          const short = price - acorns;

          return (
            <Tooltip key={kind}>
              <TooltipTrigger
                render={
                  <ToggleGroupItem
                    aria-label={`${name}, ${price} acorns${short > 0 ? `, ${short} more than the crib has` : ""}`}
                    className="buy-palette__piece"
                    data-short={short > 0 ? "" : undefined}
                    value={kind}
                  />
                }
              >
                <FurnitureIcon kind={kind} />
                <span>{name}</span>
                <span className="buy-palette__price">
                  <AcornIcon />
                  {price}
                </span>
              </TooltipTrigger>
              <TooltipContent>{blurb}</TooltipContent>
            </Tooltip>
          );
        })}
      </ToggleGroup>

      {held !== null && (
        <div className="buy-palette__hand">
          <Button onClick={onTurn} size="sm" variant="outline">
            Turn
          </Button>
          {held.id === null ? (
            <Button onClick={onPutAway} size="sm" variant="outline">
              Put back
            </Button>
          ) : (
            <Button
              aria-label={`Put away, getting ${furniturePrices[held.kind]} acorns back`}
              onClick={onPutAway}
              size="sm"
              variant="outline"
            >
              Put away
              <span className="buy-palette__price">
                <AcornIcon />+{furniturePrices[held.kind]}
              </span>
            </Button>
          )}
        </div>
      )}
    </section>
  );
};
