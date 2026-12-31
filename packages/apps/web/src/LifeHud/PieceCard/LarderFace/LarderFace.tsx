import { Button } from "@punktown/core/ui/components/button";
import { type FurnitureHolds, grocerySpecs, type Keeping, type Kept } from "@punktown/crib";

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

/**
 * What's in a fridge, a freezer or a pantry: every grocery, how many of each,
 * and how full it is. The shop is one button away, to fill it.
 */
export const LarderFace = ({ holds, kept, onShop }: LarderFaceProps) => {
  const { inside, how } = looks[holds.keeping];
  const count = kept.reduce((sum, each) => sum + each.count, 0);

  return (
    <figure className="larder-face">
      {count > 0 && (
        <div aria-label={inside} role="group">
          <ul className="larder-face__items">
            {kept.map(({ kind, count: some }) => (
              <li
                aria-label={`${grocerySpecs[kind].name}, ${some}`}
                className="larder-face__item"
                key={kind}
              >
                <GroceryIcon kind={kind} />
                <span>{grocerySpecs[kind].name}</span>
                <span className="larder-face__count">{some}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <figcaption className="larder-face__caption">
        <span>
          {count === 0
            ? "Nothing in it yet."
            : `${count} of ${holds.room} ${count === 1 ? "grocery" : "groceries"} ${how}.`}
        </span>
        <Button onClick={onShop} size="sm" variant="outline">
          Order groceries
        </Button>
      </figcaption>
    </figure>
  );
};
