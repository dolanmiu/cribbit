import { useState } from "react";

import {
  mostToBuy,
  type PetAisle,
  petAisles,
  type PetBasket,
  petBasketCost,
  petBasketLines,
  petSupplySpecs,
  stockOf,
} from "@cribbit/crib";
import { type PetSupplyKind, petSupplyKinds, petSupplyPrices } from "@cribbit/models";

import type { CribSnapshot, OpenCrib } from "../../crib/cribSnapshot";
import { PlantIcon } from "../PlantIcon";
import { Receipt } from "../Shop/Receipt/Receipt";
import { Shop } from "../Shop/Shop";
import { ShopTile } from "../Shop/ShopTile/ShopTile";
import { broughtHomeLine, nowhereToPlant, petHitchLines } from "./petShopWords";

import "./petShop.css";

type PetShopProps = {
  readonly crib: Pick<CribSnapshot, "petStock" | "purse" | "furniture">;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly buyPetSupplies: OpenCrib["buyPetSupplies"];
};

/** The basket with `kind` set to `count`, leaving it out at none. */
const withCount = (basket: PetBasket, kind: PetSupplyKind, count: number): PetBasket => {
  return Object.fromEntries(
    petSupplyKinds.flatMap((each) => {
      const some = each === kind ? count : stockOf(basket, each);

      return some > 0 ? [[each, some]] : [];
    }),
  );
};

/**
 * The pet shop, Pondweed & Paws, on the same tablet as the grocery shop: for
 * now an aisle of plants to grow in the crib's aquariums, and in time the
 * things its cats and dogs will want. Checking out pays for the whole basket
 * from the crib's acorns and brings it home, where it waits to be planted
 * from an aquarium's card.
 */
export const PetShop = ({ crib, open, onOpenChange, buyPetSupplies }: PetShopProps) => {
  const [aisle, setAisle] = useState<PetAisle>("aquatic-plants");
  const [basket, setBasket] = useState<PetBasket>({});
  const [buying, setBuying] = useState(false);
  const [bought, setBought] = useState<string | null>(null);
  const total = petBasketCost(basket);
  const lines = petBasketLines(basket);
  const short = Math.max(0, total - crib.purse.acorns);
  const nowhere = nowhereToPlant(crib.furniture.map(({ kind }) => kind));

  const handleChange = (kind: PetSupplyKind, count: number) => {
    setBasket((current) => withCount(current, kind, count));
    setBought(null);
  };

  const handleCheckOut = async () => {
    setBuying(true);

    try {
      await buyPetSupplies(basket);
      setBought(broughtHomeLine(basket));
      setBasket({});
    } catch {
      setBought("That didn't go through. Try again.");
    } finally {
      setBuying(false);
    }
  };

  return (
    <Shop
      aisle={aisle}
      aisles={petAisles}
      closeLabel="Close the pet shop"
      name="Pondweed & Paws"
      onAisleChange={setAisle}
      onOpenChange={onOpenChange}
      open={open}
      receipt={
        <Receipt
          acorns={crib.purse.acorns}
          busy={buying}
          busyLabel="Paying…"
          canCheckOut={lines.length > 0 && short === 0}
          hitches={petHitchLines(short)}
          lines={lines.map(({ kind, count }) => ({
            key: kind,
            name: petSupplySpecs[kind].name,
            count,
            cost: count * petSupplyPrices[kind],
          }))}
          onCheckOut={() => void handleCheckOut()}
          status={bought}
          total={total}
        >
          {nowhere !== null && <p className="pet-shop__note">{nowhere}</p>}
        </Receipt>
      }
      shelf={petSupplyKinds
        .filter((kind) => petSupplySpecs[kind].aisle === aisle)
        .map((kind) => (
          <ShopTile
            atHome={stockOf(crib.petStock, kind)}
            canAdd={stockOf(basket, kind) < mostToBuy(crib.petStock, kind)}
            inBasket={stockOf(basket, kind)}
            key={kind}
            name={petSupplySpecs[kind].name}
            onChange={(count) => handleChange(kind, count)}
            pack={petSupplySpecs[kind].pack}
            picture={<PlantIcon kind={kind} />}
            price={petSupplyPrices[kind]}
          />
        ))}
      shop="pets"
      tagline="For the creatures in your crib, paid in acorns"
    />
  );
};
