import { Button } from "@punktown/core/ui/components/button";
import { petKindName } from "@punktown/crib";
import { type PetCoat, petPrices, type PetSpecies } from "@punktown/models";

import { coatLooks } from "../../../pets/petLooks";
import { AcornIcon } from "../../HudIcon";
import { PetIcon } from "../../PetIcon";

type AdoptTileProps = {
  readonly species: PetSpecies;
  readonly coat: PetCoat;
  /** Whether it's the one picked out to take home. */
  readonly chosen: boolean;
  readonly onChoose: () => void;
};

/** How young each kind comes home. */
const young: Readonly<Record<PetSpecies, string>> = { cat: "a kitten", dog: "a puppy" };

/**
 * A cat or dog waiting at the shop, on a tile like any product's: its face on
 * a swatch of its coat, its coat and kind, and its price. Choosing it puts it
 * on the adoption form beside the shelves, to name and take home.
 */
export const AdoptTile = ({ species, coat, chosen, onChoose }: AdoptTileProps) => {
  const name = petKindName({ species, coat });
  const look = coatLooks[coat];

  return (
    <li className="shop-tile adopt-tile" data-chosen={chosen}>
      <span className="shop-tile__picture" style={{ background: look.swatch, color: look.ink }}>
        <PetIcon species={species} />
      </span>
      <span className="shop-tile__name">{name}</span>
      <span className="shop-tile__pack">{young[species]}</span>
      <span className="shop-tile__price">
        <AcornIcon />
        {petPrices[species]}
      </span>
      <Button
        aria-label={`Choose the ${name}`}
        aria-pressed={chosen}
        className="shop-tile__add"
        onClick={onChoose}
        size="sm"
        variant="outline"
      >
        {chosen ? "Chosen" : "Choose"}
      </Button>
    </li>
  );
};
