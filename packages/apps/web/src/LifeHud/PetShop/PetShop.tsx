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
import {
  petCoats,
  petSpecies,
  type PetSupplyKind,
  petSupplyKinds,
  petSupplyPrices,
} from "@cribbit/models";

import type { CribSnapshot, OpenCrib } from "../../crib/cribSnapshot";
import { PetSupplyIcon } from "../PetSupplyIcon";
import { Receipt } from "../Shop/Receipt/Receipt";
import { Shop } from "../Shop/Shop";
import { ShopTile } from "../Shop/ShopTile/ShopTile";
import { Adoption, type PetChoice } from "./Adoption/Adoption";
import { AdoptTile } from "./AdoptTile/AdoptTile";
import { broughtHomeLine, nobodyFor, nowhereToPlant, petHitchLines } from "./petShopWords";

import "./petShop.css";

type PetShopProps = {
  readonly crib: Pick<CribSnapshot, "petStock" | "purse" | "furniture" | "pets">;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly buyPetSupplies: OpenCrib["buyPetSupplies"];
  readonly adoptPet: OpenCrib["adoptPet"];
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

/** Every cat and dog waiting at the shop, a coat of each. */
const waiting: readonly PetChoice[] = petSpecies.flatMap((species) =>
  petCoats[species].map((coat) => ({ species, coat })),
);

/**
 * The pet shop, Pondweed & Paws, on the same tablet as the grocery shop. Its
 * first aisle has cats and dogs to adopt, one at a time, named on the form
 * beside the shelves; its others have their food and toys and plants for the
 * aquariums, bought by the basket. Either way the crib pays from its acorns
 * as it goes: a pet comes home fed, its food waits until it's hungry, and
 * plants wait to be planted from an aquarium's card.
 */
export const PetShop = ({ crib, open, onOpenChange, buyPetSupplies, adoptPet }: PetShopProps) => {
  const [aisle, setAisle] = useState<PetAisle>("cats-and-dogs");
  const [basket, setBasket] = useState<PetBasket>({});
  const [buying, setBuying] = useState(false);
  const [bought, setBought] = useState<string | null>(null);
  const [choice, setChoice] = useState<PetChoice | null>(null);
  const [adopted, setAdopted] = useState<string | null>(null);
  const total = petBasketCost(basket);
  const lines = petBasketLines(basket);
  const short = Math.max(0, total - crib.purse.acorns);
  const notes = [
    nowhereToPlant(
      basket,
      crib.furniture.map(({ kind }) => kind),
    ),
    nobodyFor(basket, crib.pets),
  ].filter((note) => note !== null);

  const handleChange = (kind: PetSupplyKind, count: number) => {
    setBasket((current) => withCount(current, kind, count));
    setBought(null);
  };

  const handleChoose = (next: PetChoice) => {
    setChoice(next);
    setAdopted(null);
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

  const adopting = aisle === "cats-and-dogs";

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
        adopting ? (
          <Adoption
            acorns={crib.purse.acorns}
            adoptPet={adoptPet}
            choice={choice}
            key={choice === null ? "none" : `${choice.species} ${choice.coat}`}
            onAdopted={() => setChoice(null)}
            onStatus={setAdopted}
            pets={crib.pets}
            status={adopted}
          />
        ) : (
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
            {notes.map((note) => (
              <p className="pet-shop__note" key={note}>
                {note}
              </p>
            ))}
          </Receipt>
        )
      }
      shelf={
        adopting
          ? waiting.map((pet) => (
              <AdoptTile
                chosen={choice?.species === pet.species && choice.coat === pet.coat}
                coat={pet.coat}
                key={`${pet.species} ${pet.coat}`}
                onChoose={() => handleChoose(pet)}
                species={pet.species}
              />
            ))
          : petSupplyKinds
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
                  picture={<PetSupplyIcon kind={kind} />}
                  price={petSupplyPrices[kind]}
                />
              ))
      }
      shop="pets"
      tagline="For the creatures in your crib, paid in acorns"
    />
  );
};
