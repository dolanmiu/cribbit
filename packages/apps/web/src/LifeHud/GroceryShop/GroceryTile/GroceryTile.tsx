import { Button } from "@cribbit/core/ui/components/button";
import { grocerySpecs } from "@cribbit/crib";
import { type GroceryKind, groceryPrices } from "@cribbit/models";

import { GroceryIcon } from "../../GroceryIcon";
import { AcornIcon } from "../../HudIcon";

type GroceryTileProps = {
  readonly kind: GroceryKind;
  /** How many are in the basket. */
  readonly inBasket: number;
  /** How many the crib has already. */
  readonly atHome: number;
  /** Whether another can go in the basket without the larder's count running past its bound. */
  readonly canAdd: boolean;
  readonly onChange: (kind: GroceryKind, count: number) => void;
};

/**
 * One grocery on the shop's shelf, as a web shop shows a product: its
 * picture, name and pack, a price tag in acorns, how many the crib has at
 * home already, and a button to add it that turns into a stepper once it's
 * in the basket.
 */
export const GroceryTile = ({ kind, inBasket, atHome, canAdd, onChange }: GroceryTileProps) => {
  const { name, pack } = grocerySpecs[kind];

  return (
    <li className="grocery-tile">
      <span className="grocery-tile__picture">
        <GroceryIcon kind={kind} />
      </span>
      <span className="grocery-tile__name">{name}</span>
      <span className="grocery-tile__pack">{pack}</span>
      <span className="grocery-tile__price">
        <AcornIcon />
        {groceryPrices[kind]}
      </span>
      {atHome > 0 && <span className="grocery-tile__home">{atHome} at home</span>}
      {inBasket === 0 ? (
        <Button
          aria-label={`Add ${name} to the basket`}
          className="grocery-tile__add"
          disabled={!canAdd}
          onClick={() => onChange(kind, 1)}
          size="sm"
          variant="outline"
        >
          Add
        </Button>
      ) : (
        <span className="grocery-tile__stepper">
          <Button
            aria-label={`One less ${name}`}
            onClick={() => onChange(kind, inBasket - 1)}
            size="icon-sm"
            variant="ghost"
          >
            −
          </Button>
          <output aria-label={`${name} in the basket`} className="grocery-tile__count">
            {inBasket}
          </output>
          <Button
            aria-label={`One more ${name}`}
            disabled={!canAdd}
            onClick={() => onChange(kind, inBasket + 1)}
            size="icon-sm"
            variant="ghost"
          >
            +
          </Button>
        </span>
      )}
    </li>
  );
};
