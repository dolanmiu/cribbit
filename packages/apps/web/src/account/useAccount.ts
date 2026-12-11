import { useCallback, useEffect, useState } from "react";

import type { Account, Accounts } from "./account";

/**
 * Where signing in has got to. `checking` lasts only until Auth reports whether
 * a session was restored, so a returning visitor never sees the sign-in page
 * flash before their meadow.
 */
export type AccountState =
  | { readonly kind: "checking" }
  | { readonly kind: "signedOut"; readonly pending: boolean; readonly failed: boolean }
  | { readonly kind: "signedIn"; readonly account: Account };

/** Popup outcomes that are the visitor's own choice, not a failure to report. */
const dismissals = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request"]);

const isDismissal = (error: unknown): boolean => {
  return (
    typeof error === "object" &&
    error !== null &&
    dismissals.has(String(Reflect.get(error, "code")))
  );
};

/** Who is signed in, and a way to sign in that reports how it went. */
export const useAccount = (
  accounts: Accounts,
): {
  state: AccountState;
  signIn: () => void;
} => {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => accounts.watch(setAccount), [accounts]);

  const signIn = useCallback(() => {
    setPending(true);
    setFailed(false);
    accounts.signIn().then(
      () => setPending(false),
      (error: unknown) => {
        setPending(false);

        if (isDismissal(error)) {
          return;
        }

        // The page only says it didn't go through; the cause, such as a host
        // Firebase doesn't authorise, belongs where a developer will look.
        console.error("Signing in didn't go through.", error);
        setFailed(true);
      },
    );
  }, [accounts]);

  if (account === undefined) {
    return { state: { kind: "checking" }, signIn };
  }

  return {
    state:
      account === null ? { kind: "signedOut", pending, failed } : { kind: "signedIn", account },
    signIn,
  };
};
