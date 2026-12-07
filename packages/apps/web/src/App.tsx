import { useMemo } from "react";

import type { Account, Accounts } from "./account/account";
import { AccountProvider } from "./account/AccountContext";
import { type AccountState, useAccount } from "./account/useAccount";
import type { CribStore } from "./crib/cribSnapshot";
import { CribGate } from "./CribGate/CribGate";
import { SignInPage, type SignInStatus } from "./SignInPage/SignInPage";

/** Who is signed in, and the cribs they open, wherever those are kept. */
export type Backend = {
  readonly accounts: Accounts;
  readonly cribs: CribStore;
};

type AppProps = {
  /** The backend, or `null` on a build with no Firebase configuration. */
  backend: Backend | null;
};

/**
 * Signing in comes first: the meadow opens only for someone signed in, and
 * everyone else sees the sign-in page.
 */
export function App({ backend }: AppProps) {
  if (backend === null) {
    return <SignInPage status="unavailable" />;
  }

  return <SignedInOnly backend={backend} />;
}

function SignedInOnly({ backend }: { backend: Backend }) {
  const { state, signIn } = useAccount(backend.accounts);

  if (state.kind === "signedIn") {
    return <SignedInMeadow account={state.account} backend={backend} />;
  }

  return <SignInPage onSignIn={signIn} status={signInStatus(state)} />;
}

function SignedInMeadow({ account, backend }: { account: Account; backend: Backend }) {
  const { accounts, cribs } = backend;
  const signedIn = useMemo(
    () => ({ account, signOut: () => void accounts.signOut() }),
    [account, accounts],
  );

  return (
    <AccountProvider value={signedIn}>
      <CribGate cribs={cribs} />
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
