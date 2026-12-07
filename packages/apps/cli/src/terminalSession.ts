import type { Firestore } from "firebase/firestore";

import type { RunningCrib } from "@cribbit/crib";
import { findCrib } from "@cribbit/crib/firestore";

import type { BrowserSignIn } from "./account/browserSignIn";
import type { TerminalAccount, TerminalAccounts } from "./account/terminalAccounts";
import { moveIn } from "./crib/moveIn";
import { runInTerminal, terminalRunner } from "./crib/terminalRunner";
import type { Checkout } from "./home/checkout";

/** How far the terminal has got, which is all its screen shows. */
export type TerminalStep =
  | { readonly kind: "starting" }
  | { readonly kind: "signingIn"; readonly url: string }
  | { readonly kind: "noCrib"; readonly webUrl: string }
  | {
      readonly kind: "running";
      readonly account: TerminalAccount;
      readonly checkout: Checkout;
      readonly crib: RunningCrib;
      readonly runnerId: string;
    }
  | { readonly kind: "failed"; readonly message: string };

/** Everything the terminal reaches outside itself, so tests can stand in for each. */
export type TerminalServices = {
  readonly accounts: TerminalAccounts;
  readonly db: Firestore;
  readonly webUrl: string;
  readonly checkout: Checkout;
  readonly startSignIn: (webUrl: string) => Promise<BrowserSignIn>;
  readonly openInBrowser: (url: string) => void;
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Runs the terminal from start to finish: signs in (through the browser if no
 * session was kept), opens the person's crib, moves the checkout's critter in
 * the first time, and runs it until stopped. Each step goes to `onStep`.
 *
 * A crib is founded by the web app, which also builds its meadow, so someone
 * with none yet is sent there first.
 */
export function startTerminal(
  services: TerminalServices,
  onStep: (step: TerminalStep) => void,
): () => Promise<void> {
  const { accounts, db, webUrl, checkout } = services;
  let stopped = false;
  let signIn: BrowserSignIn | null = null;
  let stopRunning: (() => Promise<void>) | null = null;
  const fail = (error: unknown): void => {
    if (!stopped) {
      onStep({ kind: "failed", message: messageOf(error) });
    }
  };

  async function signInThroughBrowser(): Promise<TerminalAccount> {
    signIn = await services.startSignIn(webUrl);
    onStep({ kind: "signingIn", url: signIn.url });
    services.openInBrowser(signIn.url);

    return accounts.signInWithGoogle(await signIn.idToken);
  }

  async function run(): Promise<void> {
    onStep({ kind: "starting" });
    const account = (await accounts.restore()) ?? (await signInThroughBrowser());
    const cribId = stopped ? null : await findCrib(db, account.uid);

    if (stopped) {
      return;
    }

    if (cribId === null) {
      onStep({ kind: "noCrib", webUrl });
      return;
    }

    const runner = terminalRunner(account, checkout.home);
    let movingIn = false;

    stopRunning = runInTerminal(
      db,
      cribId,
      runner,
      (crib) => {
        if (!movingIn && !crib.critters.some(({ id }) => id === checkout.home)) {
          movingIn = true;
          moveIn(db, cribId, checkout, crib.clock).catch(fail);
        }

        onStep({ kind: "running", account, checkout, crib, runnerId: runner.id });
      },
      fail,
    );
  }

  run().catch(fail);

  return async () => {
    stopped = true;
    signIn?.close();
    await stopRunning?.();
  };
}
