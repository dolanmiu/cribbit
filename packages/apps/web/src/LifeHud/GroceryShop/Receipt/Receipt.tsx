import type { CSSProperties } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { type Basket, basketCost, basketLines, grocerySpecs } from "@cribbit/crib";
import { groceryPrices } from "@cribbit/models";

import { AcornIcon } from "../../HudIcon";
import { keptIn, type RoomLine } from "../shopWords";

type ReceiptProps = {
  readonly basket: Basket;
  readonly acorns: number;
  /** How full the fridges, freezers and pantries would be with the basket put away. */
  readonly room: readonly RoomLine[];
  /** Why the basket can't go through yet, if it can't. */
  readonly hitches: readonly string[];
  readonly canCheckOut: boolean;
  /** Whether an order is on its way, so it isn't sent twice. */
  readonly ordering: boolean;
  /** What the last order brought, once it has. */
  readonly delivered: string | null;
  readonly onCheckOut: () => void;
};

/** "Fridge 12 + 3 of 30", or that there's none to keep it in. */
const RoomMeter = ({ keeping, kept, adding, room }: RoomLine) => {
  const place = keptIn[keeping];
  const full = Math.min(1, room === 0 ? 0 : (kept + adding) / room);

  return (
    <li className="receipt__room" data-over={kept + adding > room ? "" : undefined}>
      <span className="receipt__room-name">{place}</span>
      {room === 0 ? (
        <span className="receipt__room-none">none yet</span>
      ) : (
        <>
          <meter
            aria-label={`${place}, ${kept + adding} of ${room} with the basket put away`}
            className="receipt__room-meter"
            max={room}
            min={0}
            style={{ "--full": full } as CSSProperties}
            value={Math.min(room, kept + adding)}
          />
          <span className="receipt__room-count">
            {kept + adding}/{room}
          </span>
        </>
      )}
    </li>
  );
};

/**
 * The basket, printed as a till receipt beside the shelves: a line for each
 * grocery with what it comes to, the total against the crib's acorns, how
 * full the fridge, freezer and pantry would be with it all put away, why it
 * can't go through yet if it can't, and the button that sends it.
 */
export const Receipt = ({
  basket,
  acorns,
  room,
  hitches,
  canCheckOut,
  ordering,
  delivered,
  onCheckOut,
}: ReceiptProps) => {
  const lines = basketLines(basket);
  const total = basketCost(basket);

  return (
    <section aria-label="Your basket" className="receipt">
      <h3 className="receipt__title">Your basket</h3>
      {lines.length === 0 ? (
        <p className="receipt__empty">Nothing in it yet. Pick something off the shelves.</p>
      ) : (
        <ul className="receipt__lines">
          {lines.map(({ kind, count }) => (
            <li className="receipt__line" key={kind}>
              <span>
                {count} × {grocerySpecs[kind].name}
              </span>
              <span className="receipt__figure">{count * groceryPrices[kind]}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="receipt__sums">
        <dt>Total</dt>
        <dd className="receipt__figure">
          <AcornIcon />
          {total}
        </dd>
        <dt>In the purse</dt>
        <dd className="receipt__figure">
          <AcornIcon />
          {acorns}
        </dd>
      </dl>
      <ul aria-label="Room at home" className="receipt__rooms">
        {room.map((line) => (
          <RoomMeter key={line.keeping} {...line} />
        ))}
      </ul>
      {hitches.length > 0 && (
        <ul className="receipt__hitches">
          {hitches.map((hitch) => (
            <li key={hitch}>{hitch}</li>
          ))}
        </ul>
      )}
      <Button
        className="receipt__check-out"
        disabled={!canCheckOut || ordering}
        onClick={onCheckOut}
      >
        {ordering ? "Ordering…" : "Check out"}
      </Button>
      <p aria-live="polite" className="receipt__delivered" role="status">
        {delivered}
      </p>
    </section>
  );
};
