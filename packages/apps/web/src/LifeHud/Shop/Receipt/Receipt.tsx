import type { ReactNode } from "react";

import { Button } from "@cribbit/core/ui/components/button";

import { AcornIcon } from "../../HudIcon";

/** One line of a receipt: what's bought, how many, and what they come to. */
export type ReceiptLine = {
  readonly key: string;
  readonly name: string;
  readonly count: number;
  readonly cost: number;
};

type ReceiptProps = {
  readonly lines: readonly ReceiptLine[];
  readonly total: number;
  readonly acorns: number;
  /** Anything the shop shows under the sums, such as how full the larder would be. */
  readonly children?: ReactNode;
  /** Why the basket can't go through yet, if it can't. */
  readonly hitches: readonly string[];
  readonly canCheckOut: boolean;
  /** Whether the basket is on its way, so it isn't sent twice, and what to say meanwhile. */
  readonly busy: boolean;
  readonly busyLabel: string;
  /** What the last checkout came to, once it has. */
  readonly status: string | null;
  readonly onCheckOut: () => void;
};

/**
 * The basket, printed as a till receipt beside the shelves: a line for each
 * product with what it comes to, the total against the crib's acorns, what
 * the shop has to add, why it can't go through yet if it can't, and the
 * button that sends it.
 */
export const Receipt = ({
  lines,
  total,
  acorns,
  children,
  hitches,
  canCheckOut,
  busy,
  busyLabel,
  status,
  onCheckOut,
}: ReceiptProps) => {
  return (
    <section aria-label="Your basket" className="receipt">
      <h3 className="receipt__title">Your basket</h3>
      {lines.length === 0 ? (
        <p className="receipt__empty">Nothing in it yet. Pick something off the shelves.</p>
      ) : (
        <ul className="receipt__lines">
          {lines.map(({ key, name, count, cost }) => (
            <li className="receipt__line" key={key}>
              <span>
                {count} × {name}
              </span>
              <span className="receipt__figure">{cost}</span>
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
      {children}
      {hitches.length > 0 && (
        <ul className="receipt__hitches">
          {hitches.map((hitch) => (
            <li key={hitch}>{hitch}</li>
          ))}
        </ul>
      )}
      <Button className="receipt__check-out" disabled={!canCheckOut || busy} onClick={onCheckOut}>
        {busy ? busyLabel : "Check out"}
      </Button>
      <p aria-live="polite" className="receipt__delivered" role="status">
        {status}
      </p>
    </section>
  );
};
