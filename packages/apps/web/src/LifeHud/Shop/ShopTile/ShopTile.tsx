import type { ReactNode } from "react";

import { Button } from "@punktown/core/ui/components/button";

import { AcornIcon } from "../../HudIcon";

type ShopTileProps = {
  readonly name: string;
  /** How it comes, as the label says: "a punnet", "a bunch". */
  readonly pack: string;
  readonly picture: ReactNode;
  /** What one costs in acorns. */
  readonly price: number;
  /** How many are in the basket. */
  readonly inBasket: number;
  /** How many the crib has already. */
  readonly atHome: number;
  /** Whether another can go in the basket without the crib's count running past its bound. */
  readonly canAdd: boolean;
  /** Sets how many are in the basket. */
  readonly onChange: (count: number) => void;
};

/**
 * One product on a shop's shelf, as a web shop shows it: its picture, name
 * and pack, a price tag in acorns, how many the crib has at home already, and
 * a button to add it that turns into a stepper once it's in the basket.
 */
export const ShopTile = ({
  name,
  pack,
  picture,
  price,
  inBasket,
  atHome,
  canAdd,
  onChange,
}: ShopTileProps) => {
  return (
    <li className="shop-tile">
      <span className="shop-tile__picture">{picture}</span>
      <span className="shop-tile__name">{name}</span>
      <span className="shop-tile__pack">
        {pack}
        {atHome > 0 && <span className="shop-tile__home">{atHome} at home</span>}
      </span>
      <span className="shop-tile__price">
        <AcornIcon />
        {price}
      </span>
      {inBasket === 0 ? (
        <Button
          aria-label={`Add ${name} to the basket`}
          className="shop-tile__add"
          disabled={!canAdd}
          onClick={() => onChange(1)}
          size="sm"
          variant="outline"
        >
          Add
        </Button>
      ) : (
        <span className="shop-tile__stepper">
          <Button
            aria-label={`One less ${name}`}
            onClick={() => onChange(inBasket - 1)}
            size="icon-sm"
            variant="ghost"
          >
            −
          </Button>
          <output aria-label={`${name} in the basket`} className="shop-tile__count">
            {inBasket}
          </output>
          <Button
            aria-label={`One more ${name}`}
            disabled={!canAdd}
            onClick={() => onChange(inBasket + 1)}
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
