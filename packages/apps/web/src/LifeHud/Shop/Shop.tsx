import type { ReactNode } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@cribbit/core/ui/components/dialog";
import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";

import { CloseIcon } from "../HudIcon";

import "./shop.css";

type ShopProps<Aisle extends string> = {
  /** Which shop it is, which its own styles tint by. */
  readonly shop: string;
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
  /** The basket beside the shelves, as a till receipt. */
  readonly receipt: ReactNode;
};

/**
 * Shopping online, as the crib does: a shop opens on a tablet over the
 * meadow with its name under a striped awning, an aisle of shelves at a time
 * and the basket printed as a till receipt beside them. Each shop brings its
 * own goods, receipt and tint; the tablet is the same for all of them.
 */
export const Shop = <Aisle extends string>({
  shop,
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
      <DialogContent className="shop" data-shop={shop} showCloseButton={false}>
        <div className="shop__screen">
          <header className="shop__awning">
            <div>
              <DialogTitle className="shop__name">{name}</DialogTitle>
              <DialogDescription className="shop__tagline">{tagline}</DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  aria-label={closeLabel}
                  className="shop__close"
                  size="icon"
                  variant="ghost"
                />
              }
            >
              <CloseIcon />
            </DialogClose>
          </header>

          <ToggleGroup
            aria-label="Aisles"
            className="shop__aisles"
            onValueChange={handleAisleChange}
            value={[aisle]}
          >
            {aisles.map(({ aisle: value, label: aisleLabel }) => (
              <ToggleGroupItem className="shop__aisle" key={value} value={value}>
                {aisleLabel}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <div className="shop__body">
            <ul aria-label={label} className="shop__shelf" data-aisle={aisle}>
              {shelf}
            </ul>
            {receipt}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
