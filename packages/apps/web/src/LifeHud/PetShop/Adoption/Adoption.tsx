import { useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { Input } from "@punktown/core/ui/components/input";
import { petKindName, type StoredPet, suggestedPetName } from "@punktown/crib";
import { limits, type PetCoat, petPrices, type PetSpecies } from "@punktown/models";

import type { OpenCrib } from "../../../crib/cribSnapshot";
import { AcornIcon } from "../../HudIcon";
import { adoptedLine, adoptionHitches } from "../petShopWords";

/** The cat or dog picked out on the shelves. */
export type PetChoice = { readonly species: PetSpecies; readonly coat: PetCoat };

type AdoptionProps = {
  readonly choice: PetChoice | null;
  readonly pets: readonly StoredPet[];
  readonly acorns: number;
  readonly adoptPet: OpenCrib["adoptPet"];
  /** What the last adoption came to, once it has. */
  readonly status: string | null;
  readonly onStatus: (status: string | null) => void;
  /** Called once the pet is on its way home, to clear the choice. */
  readonly onAdopted: () => void;
};

/**
 * The adoption form, in the receipt's place on the Cats & dogs aisle: the
 * pet picked out, a name for it (the shop suggests one nobody in the crib
 * has), its price against the crib's acorns, why it can't come home yet if
 * it can't, and the button that brings it home, paid for in the same write.
 */
export const Adoption = ({
  choice,
  pets,
  acorns,
  adoptPet,
  status,
  onStatus,
  onAdopted,
}: AdoptionProps) => {
  const [name, setName] = useState(() =>
    choice === null ? "" : suggestedPetName(pets, choice.species),
  );
  const [adopting, setAdopting] = useState(false);
  const price = choice === null ? 0 : petPrices[choice.species];
  const hitches = choice === null ? [] : adoptionHitches(Math.max(0, price - acorns), pets, name);

  const handleAdopt = async () => {
    if (choice === null) {
      return;
    }

    setAdopting(true);

    try {
      await adoptPet(choice.species, choice.coat, name.trim());
      onStatus(adoptedLine(name.trim(), choice.species));
      onAdopted();
    } catch {
      onStatus("That didn't go through. Try again.");
    } finally {
      setAdopting(false);
    }
  };

  return (
    <section aria-label="Adoption" className="receipt adoption">
      <h3 className="receipt__title">Adopt a pet</h3>
      {choice === null ? (
        <p className="receipt__empty">Pick a cat or a dog off the shelves to take home.</p>
      ) : (
        <>
          <p className="adoption__who">{petKindName(choice)}</p>
          <label className="adoption__name">
            <span>Name</span>
            <Input
              maxLength={limits.name}
              onChange={(event) => setName(event.target.value)}
              value={name}
            />
          </label>
          <dl className="receipt__sums">
            <dt>Price</dt>
            <dd className="receipt__figure">
              <AcornIcon />
              {price}
            </dd>
            <dt>In the purse</dt>
            <dd className="receipt__figure">
              <AcornIcon />
              {acorns}
            </dd>
          </dl>
          {hitches.length > 0 && (
            <ul className="receipt__hitches">
              {hitches.map((hitch) => (
                <li key={hitch}>{hitch}</li>
              ))}
            </ul>
          )}
          <Button
            className="receipt__check-out"
            disabled={hitches.length > 0 || adopting}
            onClick={() => void handleAdopt()}
          >
            {adopting ? "Bringing home…" : `Adopt ${name.trim() || "them"}`}
          </Button>
        </>
      )}
      <p aria-live="polite" className="receipt__delivered" role="status">
        {status}
      </p>
    </section>
  );
};
