import type { ReactNode } from "react";

import { Button } from "@punktown/core/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@punktown/core/ui/components/dialog";
import { ToggleGroup, ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";

import { CloseIcon } from "../HudIcon";

import "./shop.css";

type ShopProps<Aisle extends string> = {
  readonly name: string;
  readonly tagline: string;
  /** What closing it is called, as the close button says to a screen reader. */
  readonly closeLabel: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly aisles: readonly { readonly aisle: Aisle; readonly label: string }[];
  readonly aisle: Aisle;
  readonly onAisleChange: (aisle: Aisle) => void;
  /** The aisle's products, a tile each. */
  readonly shelf: ReactNode;
  /** The basket beside the shelves. */
  readonly receipt: ReactNode;
};

/**
 * Shopping online, as the crib does: a shop opens over the meadow, an aisle
 * of its products at a time, with the basket beside them. Each shop brings
 * its own goods and basket; the rest is the same for all of them.
 */
export const Shop = <Aisle extends string>({
  name,
  tagline,
  closeLabel,
  open,
  onOpenChange,
  aisles,
  aisle,
  onAisleChange,
  shelf,
  receipt,
}: ShopProps<Aisle>) => {
  const label = aisles.find((each) => each.aisle === aisle)?.label ?? "";

  const handleAisleChange = (value: string[]) => {
    const next = aisles.find((each) => each.aisle === value[0]);

    if (next) {
      onAisleChange(next.aisle);
    }
  };

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="shop" showCloseButton={false}>
        <header className="hud-head">
          <div>
            <DialogTitle className="hud-head__name">{name}</DialogTitle>
            <DialogDescription className="hud-head__note">{tagline}</DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                aria-label={closeLabel}
                className="hud-head__close"
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <CloseIcon />
          </DialogClose>
        </header>

        <ToggleGroup
          aria-label="Aisles"
          className="hud-segments shop__aisles"
          onValueChange={handleAisleChange}
          value={[aisle]}
        >
          {aisles.map(({ aisle: value, label: aisleLabel }) => (
            <ToggleGroupItem className="hud-segment" key={value} value={value}>
              {aisleLabel}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <div className="shop__body">
          <ul aria-label={label} className="shop__shelf">
            {shelf}
          </ul>
          {receipt}
        </div>
      </DialogContent>
    </Dialog>
  );
};
