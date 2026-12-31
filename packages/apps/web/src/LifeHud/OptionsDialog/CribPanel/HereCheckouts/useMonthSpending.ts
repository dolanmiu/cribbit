import { useEffect, useState } from "react";

import { monthOf, type SpendEntry, type SpendLedger } from "@punktown/crib/spending";

/** How often to look again while the page is open, since terminals here spend too. */
const lookEveryMs = 10_000;

/** This month's calls of every agent on this computer, as they stand. */
export type MonthSpending = {
  readonly month: string;
  /** Each call, or `null` until they're read. */
  readonly entries: readonly SpendEntry[] | null;
  readonly failed: boolean;
};

/** Follows what this computer's agents have cost this month, into the next if it's left open. */
export const useMonthSpending = (spending: Pick<SpendLedger, "read">): MonthSpending => {
  const [seen, setSeen] = useState<MonthSpending>(() => ({
    month: monthOf(Date.now()),
    entries: null,
    failed: false,
  }));

  useEffect(() => {
    let current = true;
    const look = (): void => {
      const month = monthOf(Date.now());

      spending.read(month).then(
        (entries) => current && setSeen({ month, entries, failed: false }),
        () => current && setSeen({ month, entries: null, failed: true }),
      );
    };

    look();
    const timer = window.setInterval(look, lookEveryMs);

    return () => {
      current = false;
      window.clearInterval(timer);
    };
  }, [spending]);

  return seen;
};
