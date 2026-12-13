import { Button } from "@cribbit/core/ui/components/button";
import { type FurnitureHolds, grocerySpecs, type Keeping, type Kept } from "@cribbit/crib";

import { GroceryIcon } from "../../GroceryIcon";

import "./larderFace.css";

type LarderFaceProps = {
  /** What the piece keeps, and how much it has room for. */
  readonly holds: FurnitureHolds;
  /** The groceries on its shelves. */
  readonly kept: readonly Kept[];
  /** Opens the grocery shop, to fill it. */
  readonly onShop: () => void;
};

/** What a piece opened up is called, and how it keeps what's in it. */
const looks: Readonly<Record<Keeping, { readonly inside: string; readonly how: string }>> = {
  chilled: { inside: "Inside the fridge", how: "kept cold" },
  frozen: { inside: "Inside the freezer", how: "kept frozen" },
  dry: { inside: "The pantry's shelves", how: "on the shelves" },
};

/** How many things sit side by side on one shelf before the next shelf down. */
const perShelf = 5;

/** The groceries in rows, a shelf at a time, as many shelves as they need and at least three. */
const shelvesOf = (kept: readonly Kept[]): (readonly Kept[])[] => {
  const count = Math.max(3, Math.ceil(kept.length / perShelf));

  return Array.from({ length: count }, (_, shelf) =>
    kept.slice(shelf * perShelf, (shelf + 1) * perShelf),
  );
};

/**
 * A fridge, a freezer or a pantry, opened up: a lit fridge with glass
 * shelves, a frosty freezer with wire baskets, or a pantry's wooden shelves,
 * with every grocery in it standing on them, how many of each, and how full
 * it is. The shop is one button away, to fill it.
 */
export const LarderFace = ({ holds, kept, onShop }: LarderFaceProps) => {
  const { inside, how } = looks[holds.keeping];
  const count = kept.reduce((sum, each) => sum + each.count, 0);

  return (
    <figure className="larder-face" data-keeping={holds.keeping}>
      <div aria-label={inside} className="larder-face__inside" role="group">
        {shelvesOf(kept).map((shelf, row) => (
          <ul className="larder-face__shelf" key={row}>
            {shelf.map(({ kind, count: some }) => (
              <li
                aria-label={`${grocerySpecs[kind].name}, ${some}`}
                className="larder-face__item"
                key={kind}
                title={grocerySpecs[kind].name}
              >
                <GroceryIcon kind={kind} />
                {some > 1 && <span className="larder-face__count">×{some}</span>}
              </li>
            ))}
          </ul>
        ))}
      </div>
      <figcaption className="larder-face__caption">
        <span>
          {count === 0
            ? "Nothing in it yet."
            : `${count} of ${holds.room} ${count === 1 ? "grocery" : "groceries"} ${how}.`}
        </span>
        <Button className="larder-face__shop" onClick={onShop} size="sm" variant="outline">
          Order groceries
        </Button>
      </figcaption>
    </figure>
  );
};
