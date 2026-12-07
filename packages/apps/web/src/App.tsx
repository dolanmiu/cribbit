import { useMemo } from "react";

import type { Account, Accounts } from "./account/account";
import { AccountProvider } from "./account/AccountContext";
import { type AccountState, useAccount } from "./account/useAccount";
import { IsometricRtsDemo } from "./IsometricRtsDemo";
import { SignInPage, type SignInStatus } from "./SignInPage/SignInPage";

type AppProps = {
  /** How to sign in, or `null` on a build with no Firebase configuration. */
  accounts: Accounts | null;
};

/**
 * Signing in comes first: the meadow opens only for someone signed in, and
 * everyone else sees the sign-in page.
 */
export function App({ accounts }: AppProps) {
  if (accounts === null) {
    return <SignInPage status="unavailable" />;
  }

  return <SignedInOnly accounts={accounts} />;
}

function SignedInOnly({ accounts }: { accounts: Accounts }) {
  const { state, signIn } = useAccount(accounts);

  if (state.kind === "signedIn") {
    return <SignedInMeadow account={state.account} accounts={accounts} />;
  }

  return <SignInPage onSignIn={signIn} status={signInStatus(state)} />;
}

function SignedInMeadow({ account, accounts }: { account: Account; accounts: Accounts }) {
  const signedIn = useMemo(
    () => ({ account, signOut: () => void accounts.signOut() }),
    [account, accounts],
  );

  return (
    <AccountProvider value={signedIn}>
      <IsometricRtsDemo />
    </AccountProvider>
  );
}

function signInStatus(state: Exclude<AccountState, { kind: "signedIn" }>): SignInStatus {
  if (state.kind === "checking") {
    return "checking";
  }

  if (state.pending) {
    return "pending";
  }

  return state.failed ? "failed" : "ready";
}
