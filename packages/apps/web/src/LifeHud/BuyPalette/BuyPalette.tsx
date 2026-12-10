import { useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";
import { type CatalogueAisle, furnitureSpecs } from "@cribbit/crib";
import { type FurnitureKind, furnitureKinds } from "@cribbit/models";

import type { HeldPiece } from "../../furniture/buyMode";
import { FurnitureIcon } from "./FurnitureIcon";

import "./buyPalette.css";

/** The catalogue's aisles, in the order a household fills its crib: work first, then home, then garden. */
const aisles: readonly { readonly value: CatalogueAisle; readonly label: string }[] = [
  { value: "work", label: "Work" },
  { value: "home", label: "Home" },
  { value: "garden", label: "Garden" },
];

type BuyPaletteProps = {
  readonly held: HeldPiece | null;
  readonly onChoose: (kind: FurnitureKind) => void;
  readonly onTurn: () => void;
  readonly onPutAway: () => void;
};

/**
 * The catalogue, raised out of the tray while Buy is the mode, as the build tools
 * are in Build: one aisle of the catalogue at a time, and what to do with the
 * piece in hand. Pressing a piece again puts it back on the shelf.
 */
export const BuyPalette = ({ held, onChoose, onTurn, onPutAway }: BuyPaletteProps) => {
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

      <ToggleGroup
        aria-label={`${aisles.find(({ value }) => value === aisle)?.label} furniture`}
        className="buy-palette__pieces"
        onValueChange={handlePieceChange}
        value={chosen === null ? [] : [chosen]}
      >
        {stocked.map((kind) => (
          <Tooltip key={kind}>
            <TooltipTrigger
              render={<ToggleGroupItem className="buy-palette__piece" value={kind} />}
            >
              <FurnitureIcon kind={kind} />
              <span>{furnitureSpecs[kind].name}</span>
            </TooltipTrigger>
            <TooltipContent>{furnitureSpecs[kind].blurb}</TooltipContent>
          </Tooltip>
        ))}
      </ToggleGroup>

      {held !== null && (
        <div className="buy-palette__hand">
          <Button onClick={onTurn} size="sm" variant="outline">
            Turn
          </Button>
          <Button onClick={onPutAway} size="sm" variant="outline">
            {held.id === null ? "Put back" : "Put away"}
          </Button>
        </div>
      )}
    </section>
  );
};
