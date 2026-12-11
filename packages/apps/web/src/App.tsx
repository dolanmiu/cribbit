import { useMemo } from "react";

import type { Account, Accounts } from "./account/account";
import { AccountProvider } from "./account/AccountContext";
import { type AccountState, useAccount } from "./account/useAccount";
import { type ThisComputer, ThisComputerContext } from "./checkouts/thisComputer";
import { ConnectPage } from "./ConnectPage/ConnectPage";
import type { CribStore } from "./crib/cribSnapshot";
import { CribChooser } from "./CribChooser/CribChooser";
import { inviteCodeIn } from "./people/inviteLinks";
import type { People } from "./people/people";
import { SignInPage, type SignInStatus } from "./SignInPage/SignInPage";

/** Who is signed in, the cribs they open and who else is in them, wherever those are kept. */
export type Backend = {
  readonly accounts: Accounts;
  readonly cribs: CribStore;
  readonly people: People;
  /** The computer the app runs on, in the desktop app, which runs its checkouts' critters. */
  readonly computer?: ThisComputer | null;
};

type AppProps = {
  /** The backend, or `null` on a build with no Firebase configuration. */
  backend: Backend | null;
  /** Where the page is; the terminal app sends people to `connectPath` to sign it in. */
  location?: Pick<Location, "pathname" | "search">;
};

/** The page the terminal app opens to sign in through the browser. */
export const connectPath = "/connect";

/** Takes an answered invite's code out of the address, so refreshing doesn't ask again. */
const forgetInviteLink = (): void => {
  window.history.replaceState(window.history.state, "", "/");
};

/**
 * Signing in comes first: the meadow opens only for someone signed in, and
 * everyone else sees the sign-in page. An invite link (`/join/<code>`) asks
 * them in once they have. Signing a terminal in has a page of its own, which
 * doesn't need the meadow at all.
 */
export const App = ({ backend, location = window.location }: AppProps) => {
  if (location.pathname === connectPath) {
    return <ConnectPage accounts={backend?.accounts ?? null} search={location.search} />;
  }

  if (backend === null) {
    return <SignInPage status="unavailable" />;
  }

  return <SignedInOnly backend={backend} inviteCode={inviteCodeIn(location.pathname)} />;
};

type SignedInProps = {
  readonly backend: Backend;
  /** The invite the page was opened with, if it was. */
  readonly inviteCode: string | null;
};

const SignedInOnly = ({ backend, inviteCode }: SignedInProps) => {
  const { state, signIn } = useAccount(backend.accounts);

  if (state.kind === "signedIn") {
    return <SignedInMeadow account={state.account} backend={backend} inviteCode={inviteCode} />;
  }

  return (
    <SignInPage
      invited={inviteCode !== null}
      onSignIn={signIn}
      status={signInStatus(state)}
      through={backend.accounts.signsInThrough}
    />
  );
};

const SignedInMeadow = ({ account, backend, inviteCode }: SignedInProps & { account: Account }) => {
  const { accounts, cribs, people, computer = null } = backend;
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
      <ThisComputerContext value={computer}>
        <CribChooser
          cribs={cribs}
          inviteCode={inviteCode}
          onInviteAnswered={forgetInviteLink}
          people={people}
        />
      </ThisComputerContext>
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
