import { createContext, type ReactNode, useContext } from "react";

import type { Account } from "./account";

export type SignedIn = {
  readonly account: Account;
  readonly signOut: () => void;
  /** Whether they may have PunkTown's servers run their cribs, read afresh each time. */
  readonly mayHost: () => Promise<boolean>;
};

const AccountContext = createContext<SignedIn | null>(null);

/**
 * Hands the signed-in account to anything in the meadow that shows or records
 * who is playing, without threading it through every component in between.
 */
export const AccountProvider = ({ value, children }: { value: SignedIn; children: ReactNode }) => {
  return <AccountContext value={value}>{children}</AccountContext>;
};

/** The signed-in account. The meadow only renders once someone has signed in. */
export const useSignedIn = (): SignedIn => {
  const signedIn = useContext(AccountContext);

  if (signedIn === null) {
    throw new Error("useSignedIn needs an AccountProvider: the meadow is for signed-in visitors.");
  }

  return signedIn;
};
