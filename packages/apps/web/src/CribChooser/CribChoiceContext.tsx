import { createContext, type ReactNode, useContext } from "react";

import type { People } from "../people/people";

/**
 * Moving between someone's cribs, and changing who is in the open one.
 * Choosing another crib closes the meadow and opens it afresh, so these sit
 * above the meadow rather than among its writes.
 */
export type CribChoice = {
  readonly people: People;
  /** Opens another of their cribs, or with `null` their own, and remembers the choice. */
  readonly openCrib: (cribId: string | null) => void;
  /** Founds a crib of their own, for someone so far only invited into others, and opens it. */
  readonly foundCrib: () => Promise<void>;
  /** Takes them out of a crib they were invited into, then opens their own. */
  readonly leaveCrib: (cribId: string) => void;
  /** Renames the crib, which only its owner may. */
  readonly renameCrib: (cribId: string, name: string) => Promise<void>;
};

const CribChoiceContext = createContext<CribChoice | null>(null);

/** Hands the choice of crib to the pages that offer it, deep in the meadow's options. */
export const CribChoiceProvider = ({
  value,
  children,
}: {
  value: CribChoice;
  children: ReactNode;
}) => {
  return <CribChoiceContext value={value}>{children}</CribChoiceContext>;
};

/** The choice of crib. Only a meadow opened through `CribChooser` has one. */
export const useCribChoice = (): CribChoice => {
  const choice = useContext(CribChoiceContext);

  if (choice === null) {
    throw new Error(
      "useCribChoice needs a CribChoiceProvider: open the meadow through CribChooser.",
    );
  }

  return choice;
};
