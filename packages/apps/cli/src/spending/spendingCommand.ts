import { totalWords } from "@punktown/crib";
import {
  gapWords,
  monthOf,
  monthWords,
  spendBook,
  type SpendLedger,
  type SpendLine,
} from "@punktown/crib/spending";

/** What `punktown spending` reaches outside itself, so tests can stand in for each. */
export type SpendingCommandServices = {
  readonly ledger: Pick<SpendLedger, "read">;
  readonly now: () => number;
  readonly print: (line: string) => void;
};

/** One way of splitting the total, its names in a column of their own. */
const section = (heading: string, lines: readonly SpendLine[]): string[] => {
  const width = Math.max(...lines.map(({ name }) => name.length));

  return [
    "",
    heading,
    ...lines.map(({ name, total }) => `  ${name.padEnd(width)}  ${totalWords(total, "call")}`),
  ];
};

/**
 * `punktown spending`: what this computer's agents have cost in a month,
 * whichever checkout, crib or app they ran for, and where it went. It counts
 * every call, so the small ones nobody asked for by name show too.
 */
export const runSpendingCommand = async (
  { month }: { readonly month?: string },
  { ledger, now, print }: SpendingCommandServices,
): Promise<number> => {
  const asked = month ?? monthOf(now());
  const book = spendBook(await ledger.read(asked));

  if (book.total.count === 0) {
    print(`No agent was called on this computer in ${monthWords(asked)}.`);
    return 0;
  }

  const gaps = gapWords(book);

  [
    `What this computer's agents cost in ${monthWords(asked)}`,
    `  ${totalWords(book.total, "call")}`,
    ...section("By agent", book.byAgent),
    // Without a key added here, every call is by an agent's own sign-in, which is nothing to split by.
    ...(book.byKey.some(({ id }) => id !== "none") ? section("By API key", book.byKey) : []),
    ...section("By critter", book.byCritter),
    ...section("By what it was for", book.byKind),
    ...(gaps.length === 0 ? [] : ["", ...gaps]),
  ].forEach(print);

  return 0;
};
