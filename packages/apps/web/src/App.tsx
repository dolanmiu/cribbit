import { useMemo } from "react";

import type { Account, Accounts } from "./account/account";
import { AccountProvider } from "./account/AccountContext";
import { type AccountState, useAccount } from "./account/useAccount";
import { ConnectPage } from "./ConnectPage/ConnectPage";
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
  /** Where the page is; the terminal app sends people to `connectPath` to sign it in. */
  location?: Pick<Location, "pathname" | "search">;
};

/** The page the terminal app opens to sign in through the browser. */
export const connectPath = "/connect";

/**
 * Signing in comes first: the meadow opens only for someone signed in, and
 * everyone else sees the sign-in page. Signing a terminal in has a page of its
 * own, which doesn't need the meadow at all.
 */
export const App = ({ backend, location = window.location }: AppProps) => {
  if (location.pathname === connectPath) {
    return <ConnectPage accounts={backend?.accounts ?? null} search={location.search} />;
  }

  if (backend === null) {
    return <SignInPage status="unavailable" />;
  }

  return <SignedInOnly backend={backend} />;
};

const SignedInOnly = ({ backend }: { backend: Backend }) => {
  const { state, signIn } = useAccount(backend.accounts);

  if (state.kind === "signedIn") {
    return <SignedInMeadow account={state.account} backend={backend} />;
  }

  return <SignInPage onSignIn={signIn} status={signInStatus(state)} />;
};

const SignedInMeadow = ({ account, backend }: { account: Account; backend: Backend }) => {
  const { accounts, cribs } = backend;
  const signedIn = useMemo(
    () => ({
      account,
      signOut: () => void accounts.signOut(),
      mayHost: () => accounts.mayHost(),
    }),
    [account, accounts],
  );

  return (
    <AccountProvider value={signedIn}>
      <CribGate cribs={cribs} />
    </AccountProvider>
  );
};

const signInStatus = (state: Exclude<AccountState, { kind: "signedIn" }>): SignInStatus => {
  if (state.kind === "checking") {
    return "checking";
  }

  if (state.pending) {
    return "pending";
  }

  return state.failed ? "failed" : "ready";
};
