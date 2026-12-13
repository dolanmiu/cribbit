import { type FormEvent, useId, useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { Input } from "@cribbit/core/ui/components/input";
import {
  mealsFor,
  petDoingAt,
  petKindName,
  petLevelsAt,
  petNeeds,
  type PetStock,
  type StoredPet,
  toysOwned,
} from "@cribbit/crib";
import { limits } from "@cribbit/models";

import type { OpenCrib } from "../../crib/cribSnapshot";
import { coatLooks } from "../../pets/petLooks";
import { CloseIcon } from "../HudIcon";
import { PetIcon } from "../PetIcon";
import { doingLine, mealsLine, toysLine } from "./petCardWords";
import { PetMeter } from "./PetMeter/PetMeter";

import "../hudCard.css";
import "./petCard.css";

type PetCardProps = {
  readonly pet: StoredPet;
  readonly petStock: PetStock;
  /** The meadow minute, which says how it's doing and what it's up to. */
  readonly minute: number;
  readonly onRename: OpenCrib["renamePet"];
  /** Opens the pet shop, for its food and toys. */
  readonly onPetShop: () => void;
  readonly onClose: () => void;
};

/**
 * A cat or dog clicked in the meadow, raised in the critter card's place:
 * its name, which anyone can change, its coat and kind, what it's up to, how
 * fed and how happy it is, and what the crib has in for it, with the way to
 * the pet shop for more. It eats and plays on its own; all its card asks of
 * anyone is to keep it in food and toys.
 */
export const PetCard = ({ pet, petStock, minute, onRename, onPetShop, onClose }: PetCardProps) => {
  const titleId = useId();
  const [renaming, setRenaming] = useState<string | null>(null);
  const toys = toysOwned(petStock, pet.species);
  const meals = mealsFor(petStock, pet.species);
  const levels = petLevelsAt(pet, toys.length, minute);
  const doing = petDoingAt(pet, toys, meals > 0, minute);
  const look = coatLooks[pet.coat];

  const handleRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const name = renaming?.trim() ?? "";

    if (name !== "" && name !== pet.name) {
      void onRename(pet.id, name);
    }

    setRenaming(null);
  };

  return (
    <section aria-labelledby={titleId} className="hud-card pet-card">
      <header className="hud-card__header">
        <span className="pet-card__face" style={{ background: look.swatch, color: look.ink }}>
          <PetIcon species={pet.species} />
        </span>
        <div className="pet-card__who">
          <h2 className="hud-card__title" id={titleId}>
            {pet.name}
          </h2>
          <p className="hud-card__lede">{petKindName(pet)}</p>
        </div>
        <Button
          aria-label={`Close ${pet.name}'s card`}
          className="hud-card__close"
          onClick={onClose}
          size="icon-xs"
          variant="ghost"
        >
          <CloseIcon />
        </Button>
      </header>

      <p className="pet-card__doing">{doingLine(pet, doing)}</p>

      <ul aria-label={`How ${pet.name} is doing`} className="pet-card__needs">
        {petNeeds.map((need) => (
          <PetMeter key={need} level={levels[need]} need={need} />
        ))}
      </ul>

      <div className="hud-slip pet-card__larder">
        <p>{mealsLine(pet.name, meals)}</p>
        <p>{toysLine(toys)}</p>
        <Button className="pet-card__shop" onClick={onPetShop} size="sm" variant="outline">
          Visit the pet shop
        </Button>
      </div>

      {renaming === null ? (
        <Button
          className="pet-card__rename"
          onClick={() => setRenaming(pet.name)}
          size="sm"
          variant="ghost"
        >
          Rename {pet.name}
        </Button>
      ) : (
        <form className="pet-card__rename-form" onSubmit={handleRename}>
          <Input
            aria-label={`A new name for ${pet.name}`}
            autoFocus
            maxLength={limits.name}
            onChange={(event) => setRenaming(event.target.value)}
            value={renaming}
          />
          <Button size="sm" type="submit">
            Save
          </Button>
        </form>
      )}
    </section>
  );
};
