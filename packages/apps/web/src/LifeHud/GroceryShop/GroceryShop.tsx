import { useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@cribbit/core/ui/components/dialog";
import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";
import {
  type Basket,
  canDeliver,
  countOf,
  type GroceryAisle,
  groceryAisles,
  grocerySpecs,
  mostToAdd,
  orderHitches,
} from "@cribbit/crib";
import { type GroceryKind, groceryKinds } from "@cribbit/models";

import type { CribSnapshot, OpenCrib } from "../../crib/cribSnapshot";
import { CloseIcon } from "../HudIcon";
import { GroceryTile } from "./GroceryTile/GroceryTile";
import { Receipt } from "./Receipt/Receipt";
import { deliveryLine, hitchLines, roomLines } from "./shopWords";

import "./groceryShop.css";

type GroceryShopProps = {
  readonly crib: Pick<CribSnapshot, "larder" | "purse" | "furniture">;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly orderGroceries: OpenCrib["orderGroceries"];
};

/** The basket with `kind` set to `count`, leaving it out at none. */
const withCount = (basket: Basket, kind: GroceryKind, count: number): Basket => {
  return Object.fromEntries(
    groceryKinds.flatMap((each) => {
      const some = each === kind ? count : (basket[each] ?? 0);

      return some > 0 ? [[each, some]] : [];
    }),
  );
};

/** What's left of the basket once a delivery has taken what it brought. */
const leftOver = (basket: Basket, delivered: Basket): Basket => {
  return groceryKinds.reduce(
    (left, kind) => withCount(left, kind, (left[kind] ?? 0) - (delivered[kind] ?? 0)),
    basket,
  );
};

/**
 * Ordering groceries online, for now: the crib's grocery shop opens on a
 * tablet over the meadow, an aisle of shelves at a time, with the basket
 * printed as a till receipt beside them. Checking out pays for it all from
 * the crib's acorns and has it put away in the fridge, the freezer and the
 * pantry, so it only goes through with room for everything and the acorns to
 * pay. The basket stays filled while the shop is closed, as a web shop's
 * does.
 */
export const GroceryShop = ({ crib, open, onOpenChange, orderGroceries }: GroceryShopProps) => {
  const [aisle, setAisle] = useState<GroceryAisle>("fruit-veg");
  const [basket, setBasket] = useState<Basket>({});
  const [ordering, setOrdering] = useState(false);
  const [delivered, setDelivered] = useState<string | null>(null);
  const kinds = crib.furniture.map(({ kind }) => kind);
  const hitches = orderHitches(basket, crib.larder, kinds, crib.purse.acorns);
  const room = roomLines(basket, crib.larder, kinds);
  const shelf = groceryKinds.filter((kind) => grocerySpecs[kind].aisle === aisle);
  const aisleLabel = groceryAisles.find((each) => each.aisle === aisle)?.label ?? "";

  const handleAisleChange = (value: string[]) => {
    const next = groceryAisles.find((each) => each.aisle === value[0]);

    if (next) {
      setAisle(next.aisle);
    }
  };

  const handleChange = (kind: GroceryKind, count: number) => {
    setBasket((current) => withCount(current, kind, count));
    setDelivered(null);
  };

  const handleCheckOut = async () => {
    setOrdering(true);

    try {
      const delivery = await orderGroceries(basket);

      setBasket((current) => leftOver(current, delivery.delivered));
      setDelivered(deliveryLine(delivery));
    } catch {
      setDelivered("That order didn't go through. Try again.");
    } finally {
      setOrdering(false);
    }
  };

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="grocery-shop" showCloseButton={false}>
        <div className="grocery-shop__screen">
          <header className="grocery-shop__awning">
            <div>
              <DialogTitle className="grocery-shop__name">Mossbell Market</DialogTitle>
              <DialogDescription className="grocery-shop__tagline">
                Fresh to your door, paid in acorns
              </DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  aria-label="Close the grocery shop"
                  className="grocery-shop__close"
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
            className="grocery-shop__aisles"
            onValueChange={handleAisleChange}
            value={[aisle]}
          >
            {groceryAisles.map(({ aisle: value, label }) => (
              <ToggleGroupItem className="grocery-shop__aisle" key={value} value={value}>
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <div className="grocery-shop__body">
            <ul aria-label={aisleLabel} className="grocery-shop__shelf" data-aisle={aisle}>
              {shelf.map((kind) => (
                <GroceryTile
                  atHome={countOf(crib.larder, kind)}
                  canAdd={(basket[kind] ?? 0) < mostToAdd(crib.larder, kind)}
                  inBasket={basket[kind] ?? 0}
                  key={kind}
                  kind={kind}
                  onChange={handleChange}
                />
              ))}
            </ul>
            <Receipt
              acorns={crib.purse.acorns}
              basket={basket}
              canCheckOut={canDeliver(hitches, basket)}
              delivered={delivered}
              hitches={hitchLines(hitches, room)}
              onCheckOut={() => void handleCheckOut()}
              ordering={ordering}
              room={room}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
