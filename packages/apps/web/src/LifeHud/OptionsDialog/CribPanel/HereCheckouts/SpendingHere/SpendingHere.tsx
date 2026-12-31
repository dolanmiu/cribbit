import { useId, useState } from "react";

import { ToggleGroup, ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";
import { totalWords } from "@punktown/crib";
import {
  gapWords,
  monthWords,
  type SpendBook,
  spendBook,
  type SpendLedger,
} from "@punktown/crib/spending";

import { useMonthSpending } from "../useMonthSpending";

/** The ways to split the total, by what someone might be looking for. */
const splits = [
  { id: "byAgent", label: "Agent" },
  { id: "byKey", label: "API key" },
  { id: "byCritter", label: "Critter" },
  { id: "byKind", label: "What for" },
] as const satisfies readonly { readonly id: keyof SpendBook; readonly label: string }[];

type SplitId = (typeof splits)[number]["id"];

type SpendingHereProps = {
  readonly spending: Pick<SpendLedger, "read">;
};

/**
 * What this computer's agents have cost this month, its terminals' included,
 * and where it went. It counts every call, so the chats and choices nobody
 * asked for by name show beside the tasks. It's the person's own bill, read
 * from this computer, so nobody else in the crib sees it.
 */
export const SpendingHere = ({ spending }: SpendingHereProps) => {
  const labelId = useId();
  const { month, entries, failed } = useMonthSpending(spending);
  const [split, setSplit] = useState<SplitId>("byAgent");

  if (failed) {
    return (
      <p className="options-panel__note" role="alert">
        {"What the agents here have cost couldn't be read."}
      </p>
    );
  }

  if (entries === null) {
    return null;
  }

  const book = spendBook(entries);

  return (
    <div aria-labelledby={labelId} className="here-checkouts__agent" role="group">
      <span className="here-checkouts__label" id={labelId}>
        Cost in {monthWords(month)}
      </span>
      {book.total.count === 0 ? (
        <p className="options-panel__note">
          Nothing yet. Every call of an agent on this computer counts, its terminals&apos; included.
        </p>
      ) : (
        <>
          <p className="here-checkouts__total">{totalWords(book.total, "call")}</p>
          <ToggleGroup
            aria-label="Split by"
            onValueChange={(value: string[]) =>
              value[0] !== undefined && setSplit(value[0] as SplitId)
            }
            spacing={0}
            value={[split]}
            variant="outline"
          >
            {splits.map(({ id, label }) => (
              <ToggleGroupItem key={id} value={id}>
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <dl className="here-checkouts__costs">
            {book[split].map(({ id, name, total }) => (
              <div className="here-checkouts__cost" key={id}>
                <dt>{name}</dt>
                <dd>{totalWords(total, "call")}</dd>
              </div>
            ))}
          </dl>
          {gapWords(book).map((gap) => (
            <p className="options-panel__note" key={gap}>
              {gap}
            </p>
          ))}
        </>
      )}
    </div>
  );
};
