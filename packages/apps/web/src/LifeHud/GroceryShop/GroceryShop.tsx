import { useState } from "react";

import {
  type Basket,
  basketCost,
  basketLines,
  canDeliver,
  countOf,
  type GroceryAisle,
  groceryAisles,
  grocerySpecs,
  mostToAdd,
  orderHitches,
} from "@cribbit/crib";
import { type GroceryKind, groceryKinds, groceryPrices } from "@cribbit/models";

import type { CribSnapshot, OpenCrib } from "../../crib/cribSnapshot";
import { GroceryIcon } from "../GroceryIcon";
import { Receipt } from "../Shop/Receipt/Receipt";
import { Shop } from "../Shop/Shop";
import { ShopTile } from "../Shop/ShopTile/ShopTile";
import { RoomMeters } from "./RoomMeters/RoomMeters";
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
 * Ordering groceries online, for now: Mossbell Market opens on the crib's
 * shopping tablet, an aisle of shelves at a time. Checking out pays for it
 * all from the crib's acorns and has it put away in the fridge, the freezer
 * and the pantry, so it only goes through with room for everything and the
 * acorns to pay. The basket stays filled while the shop is closed, as a web
 * shop's does.
 */
export const GroceryShop = ({ crib, open, onOpenChange, orderGroceries }: GroceryShopProps) => {
  const [aisle, setAisle] = useState<GroceryAisle>("fruit-veg");
  const [basket, setBasket] = useState<Basket>({});
  const [ordering, setOrdering] = useState(false);
  const [delivered, setDelivered] = useState<string | null>(null);
  const kinds = crib.furniture.map(({ kind }) => kind);
  const hitches = orderHitches(basket, crib.larder, kinds, crib.purse.acorns);
  const room = roomLines(basket, crib.larder, kinds);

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
    <Shop
      aisle={aisle}
      aisles={groceryAisles}
      closeLabel="Close the grocery shop"
      name="Mossbell Market"
      onAisleChange={setAisle}
      onOpenChange={onOpenChange}
      open={open}
      receipt={
        <Receipt
          acorns={crib.purse.acorns}
          busy={ordering}
          busyLabel="Ordering…"
          canCheckOut={canDeliver(hitches, basket)}
          hitches={hitchLines(hitches, room)}
          lines={basketLines(basket).map(({ kind, count }) => ({
            key: kind,
            name: grocerySpecs[kind].name,
            count,
            cost: count * groceryPrices[kind],
          }))}
          onCheckOut={() => void handleCheckOut()}
          status={delivered}
          total={basketCost(basket)}
        >
          <RoomMeters room={room} />
        </Receipt>
      }
      shelf={groceryKinds
        .filter((kind) => grocerySpecs[kind].aisle === aisle)
        .map((kind) => (
          <ShopTile
            atHome={countOf(crib.larder, kind)}
            canAdd={(basket[kind] ?? 0) < mostToAdd(crib.larder, kind)}
            inBasket={basket[kind] ?? 0}
            key={kind}
            name={grocerySpecs[kind].name}
            onChange={(count) => handleChange(kind, count)}
            pack={grocerySpecs[kind].pack}
            picture={<GroceryIcon kind={kind} />}
            price={groceryPrices[kind]}
          />
        ))}
      shop="market"
      tagline="Fresh to your door, paid in acorns"
    />
  );
};
