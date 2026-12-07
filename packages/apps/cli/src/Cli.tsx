#!/usr/bin/env node
import { render } from "ink";

import { startBrowserSignIn } from "./account/browserSignIn";
import { forgetSession } from "./account/fileSession";
import { openInBrowser } from "./account/openInBrowser";
import { createTerminalAccounts } from "./account/terminalAccounts";
import { findCheckout, machineId } from "./home/checkout";
import { connectFirebase, sessionFile } from "./services/firebase";
import { readSettings } from "./settings";
import { startTerminal, type TerminalStep } from "./terminalSession";
import { TerminalScreen } from "./ui/TerminalScreen";

const usage = `Usage: cribbit [sign-out]

  cribbit           Connect this checkout to your crib and run its critter
  cribbit sign-out  Sign this computer's terminal out of Cribbit`;

/** Steps after which the terminal has nothing more to do. */
const finalSteps: ReadonlySet<TerminalStep["kind"]> = new Set(["noCrib", "failed"]);

async function run(command: string | undefined): Promise<number> {
  const settings = readSettings();

  if (command === "sign-out") {
    await forgetSession(sessionFile(settings.configDir));
    console.log("Signed out.");
    return 0;
  }

  if (command !== undefined) {
    console.log(usage);
    return command === "--help" || command === "-h" ? 0 : 1;
  }

  const firebase = connectFirebase(settings.configDir);

  if (firebase === null) {
    console.error("This build of cribbit has no Firebase configuration, so it can't sign in.");
    return 1;
  }

  const checkout = await findCheckout(process.cwd(), await machineId(settings.configDir));
  const app = render(<TerminalScreen step={{ kind: "starting" }} />);
  const latest: { step: TerminalStep["kind"] } = { step: "starting" };
  const stop = startTerminal(
    {
      accounts: createTerminalAccounts(firebase.auth),
      db: firebase.db,
      webUrl: settings.webUrl,
      checkout,
      startSignIn: startBrowserSignIn,
      openInBrowser,
    },
    (step) => {
      latest.step = step.kind;
      app.rerender(<TerminalScreen step={step} />);

      if (finalSteps.has(step.kind)) {
        app.unmount();
      }
    },
  );

  process.once("SIGINT", () => app.unmount());
  await app.waitUntilExit();
  await stop();

  return latest.step === "failed" ? 1 : 0;
}

// Firebase keeps connections open, so the process is ended once the runner has left.
run(process.argv[2]).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
