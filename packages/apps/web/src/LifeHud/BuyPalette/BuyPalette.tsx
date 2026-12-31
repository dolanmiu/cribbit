import { useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { ToggleGroup, ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@punktown/core/ui/components/tooltip";
import { type CatalogueAisle, furnitureSpecs } from "@punktown/crib";
import { acornSettings, costOf, type FurnitureKind, furnitureKinds } from "@punktown/models";

import type { HeldPiece } from "../../furniture/buyMode";
import { FurnitureIcon } from "../FurnitureIcon";
import { AcornIcon } from "../HudIcon";
import { FloorPicker } from "./FloorPicker/FloorPicker";
import { type Shelf, shelfLabelOf, type ShelfTag, shelfTagOf, shelfTipOf } from "./shelfTag";

import "./buyPalette.css";

/**
 * The catalogue's aisles, in the order a household fills its crib: work
 * first, then home, its kitchen and bathroom, then things to play with and
 * tanks of fish and plants to keep, then garden, then the treasures it finds
 * along the way.
 */
const aisles: readonly { readonly value: CatalogueAisle; readonly label: string }[] = [
  { value: "work", label: "Work" },
  { value: "home", label: "Home" },
  { value: "kitchen", label: "Kitchen" },
  { value: "bathroom", label: "Bathroom" },
  { value: "play", label: "Play" },
  { value: "tanks", label: "Tanks" },
  { value: "garden", label: "Garden" },
  { value: "treasures", label: "Treasures" },
];

/** What a tile shows under its name: a price, or how a treasure stands. */
const ShelfTagText = ({ tag }: { readonly tag: ShelfTag }) => {
  switch (tag.kind) {
    case "price":
      return (
        <span className="buy-palette__price">
          <AcornIcon />
          {tag.price}
        </span>
      );
    case "found":
      return <span className="buy-palette__found">Found</span>;
    case "out":
      return <span className="buy-palette__found">Out</span>;
    case "hidden":
      return (
        <span className="buy-palette__progress">
          {tag.counted}/{tag.reach}
        </span>
      );
  }
};

type BuyPaletteProps = Shelf & {
  /** The storey being furnished, and the highest there is. */
  readonly floor: number;
  readonly topFloor: number;
  readonly onGoToFloor: (floor: number) => void;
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
 * Treasures are shelved the same way: one not found yet says how far the crib
 * has got towards it, and the tray says what's left. Houses with an upstairs are
 * furnished a floor at a time.
 */
export const BuyPalette = ({
  acorns,
  tallies,
  out,
  floor,
  topFloor,
  onGoToFloor,
  held,
  onChoose,
  onTurn,
  onPutAway,
}: BuyPaletteProps) => {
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
          className="hud-segments buy-palette__aisles"
          onValueChange={handleAisleChange}
          value={[aisle]}
        >
          {aisles.map(({ value, label }) => (
            <ToggleGroupItem className="hud-segment buy-palette__aisle" key={value} value={value}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FloorPicker floor={floor} onGoTo={onGoToFloor} topFloor={topFloor} />
        <p className="buy-palette__earning">
          {aisle === "treasures"
            ? "Work done and work looked over turn up treasures"
            : `Each task done earns ${acornSettings.perTask} acorns`}
        </p>
      </div>

      <ToggleGroup
        aria-label={`${aisles.find(({ value }) => value === aisle)?.label} furniture`}
        className="buy-palette__pieces"
        onValueChange={handlePieceChange}
        value={chosen === null ? [] : [chosen]}
      >
        {stocked.map((kind) => {
          const tag = shelfTagOf(kind, { acorns, tallies, out });
          const outOfReach = (tag.kind === "price" && tag.short > 0) || tag.kind === "hidden";

          return (
            <Tooltip key={kind}>
              <TooltipTrigger
                render={
                  <ToggleGroupItem
                    aria-label={shelfLabelOf(kind, tag)}
                    className="buy-palette__piece"
                    data-short={outOfReach ? "" : undefined}
                    value={kind}
                  />
                }
              >
                <FurnitureIcon kind={kind} />
                <span>{furnitureSpecs[kind].name}</span>
                <ShelfTagText tag={tag} />
              </TooltipTrigger>
              <TooltipContent>{shelfTipOf(kind)}</TooltipContent>
            </Tooltip>
          );
        })}
      </ToggleGroup>

      {held !== null && (
        <div className="buy-palette__hand">
          <Button onClick={onTurn} size="sm" variant="outline">
            Turn
          </Button>
          {held.id === null && (
            <Button onClick={onPutAway} size="sm" variant="outline">
              Put back
            </Button>
          )}
          {held.id !== null && costOf(held.kind) === 0 && (
            <Button
              aria-label="Put away, back on its shelf"
              onClick={onPutAway}
              size="sm"
              variant="outline"
            >
              Put away
            </Button>
          )}
          {held.id !== null && costOf(held.kind) > 0 && (
            <Button
              aria-label={`Put away, getting ${costOf(held.kind)} acorns back`}
              onClick={onPutAway}
              size="sm"
              variant="outline"
            >
              Put away
              <span className="buy-palette__price">
                <AcornIcon />+{costOf(held.kind)}
              </span>
            </Button>
          )}
        </div>
      )}
    </section>
  );
};
