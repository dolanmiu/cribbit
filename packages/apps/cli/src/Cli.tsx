#!/usr/bin/env node
import { render } from "ink";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

import { mergeIn, type PermissionAnswer, undoIn, worktreesOf } from "@punktown/crib/agents";
import { keyRing } from "@punktown/crib/keys";
import { createPluginRelay, createPluginSignIns, createSourceReader } from "@punktown/crib/plugins";
import { ledgerIn } from "@punktown/crib/spending";
import { cribToolsOn } from "@punktown/crib/tools";

import { startBrowserSignIn } from "./account/browserSignIn";
import { forgetSession } from "./account/fileSession";
import { openInBrowser } from "./account/openInBrowser";
import { createTerminalAccounts } from "./account/terminalAccounts";
import { chooseAgent } from "./agents/agentChoice";
import { runAgentsCommand } from "./agents/agentsCommand";
import {
  agentsFile,
  readAgentsSettings,
  turnsFolder,
  turnsOnThisComputer,
} from "./agents/agentTurns";
import { runLaunchedAgent } from "./agents/launchAgent";
import { hostTools } from "./agents/toolsListener";
import { readCommand, usage } from "./command";
import { checkoutPlaceOf } from "./crew/checkoutPlace";
import { terminalMachine } from "./crew/terminalMachine";
import { findCheckout, machineId } from "./home/checkout";
import { askSecret } from "./keys/askSecret";
import { environmentWith, keyFile, keysFile } from "./keys/keyFile";
import { runKeysCommand } from "./keys/keysCommand";
import { serveCribTools } from "./mcp/serveCribTools";
import { cribPlugins } from "./plugins/cribPlugins";
import { pluginLogins, pluginLoginsFile } from "./plugins/pluginLogins";
import { runPluginsCommand } from "./plugins/pluginsCommand";
import { signInToPlugin } from "./plugins/signInToPlugin";
import { connectFirebase, sessionFile } from "./services/firebase";
import { readSettings } from "./settings";
import { runSpendingCommand } from "./spending/spendingCommand";
import { spendingFiles, spendingFolder } from "./spending/spendingFiles";
import {
  startTerminal,
  type Steered,
  type Steering,
  type TerminalSession,
  type TerminalStep,
} from "./terminalSession";
import { TerminalScreen } from "./ui/TerminalScreen";

/** Steps after which the terminal has nothing more to do. */
const finalSteps: ReadonlySet<TerminalStep["kind"]> = new Set(["noCrib", "whichCrib", "failed"]);

const run = async (args: readonly string[]): Promise<number> => {
  const settings = readSettings();
  const command = readCommand(args);

  const logins = pluginLogins(pluginLoginsFile(settings.configDir));
  const signIns = createPluginSignIns({ logins, now: Date.now });
  const spending = ledgerIn(spendingFiles(spendingFolder(settings.configDir)));
  const keys = keyFile(settings.configDir);

  if (command.kind === "signOut") {
    await forgetSession(sessionFile(settings.configDir));
    await logins.forgetAll();
    console.log("Signed out.");
    return 0;
  }

  if (command.kind === "agents") {
    return runAgentsCommand(command, {
      file: agentsFile(settings.configDir),
      folder: turnsFolder(settings.configDir),
      print: (line) => console.log(line),
    });
  }

  if (command.kind === "keys") {
    return runKeysCommand(command, {
      store: keys,
      ledger: spending,
      askSecret,
      now: Date.now,
      print: (line) => console.log(line),
    });
  }

  if (command.kind === "spending") {
    return runSpendingCommand(command, {
      ledger: spending,
      now: Date.now,
      print: (line) => console.log(line),
    });
  }

  if (command.kind === "help" || command.kind === "wrong") {
    console.log(command.kind === "help" ? usage : command.message);
    return command.kind === "help" ? 0 : 1;
  }

  const firebase = connectFirebase(settings.configDir);

  if (firebase === null) {
    console.error("This build of punktown has no Firebase configuration, so it can't sign in.");
    return 1;
  }

  if (command.kind === "mcp") {
    return serveCribTools(firebase, command);
  }

  if (command.kind === "plugins") {
    return runPluginsCommand(command, {
      plugins: () =>
        cribPlugins(createTerminalAccounts(firebase.auth), firebase.db, settings.webUrl),
      logins,
      needsSignIn: signIns.needsSignIn,
      signIn: (url, open) => signInToPlugin(url, { logins, open, now: Date.now }),
      openInBrowser,
      print: (line) => console.log(line),
    });
  }

  const checkout = await findCheckout(process.cwd(), await machineId(settings.configDir));
  // A chatting agent works in a folder of its own with nothing in it, so there's nothing to look at.
  const chatFolder = join(settings.configDir, "chat");

  await mkdir(chatFolder, { recursive: true });

  if (command.crew > 1 && !existsSync(join(checkout.path, ".git"))) {
    console.error(
      "A crew works in git worktrees of the checkout, so run --crew in a git checkout.",
    );
    return 1;
  }

  const addedKeys = await keys.list().catch(() => null);

  if (addedKeys === null) {
    console.error(
      `The API keys in ${keysFile(settings.configDir)} can't be read, so no agent could start. ` +
        "Mend or delete that file, then run punktown again.",
    );
    return 1;
  }

  // The session reports its first step before it is returned, so the screen
  // reaches it through here once it is.
  const latest: { step: TerminalStep; session: TerminalSession | null } = {
    step: { kind: "starting" },
    session: null,
  };
  const onAnswer = (critterId: string, answer: PermissionAnswer): void =>
    latest.session?.answer(critterId, answer);
  const onSteer = async (critterId: string, steering: Steering): Promise<Steered> =>
    latest.session?.steer(critterId, steering) ?? "over";
  const app = render(<TerminalScreen step={latest.step} />);
  const session = startTerminal(
    {
      accounts: createTerminalAccounts(firebase.auth),
      db: firebase.db,
      webUrl: settings.webUrl,
      checkout,
      crib: command.crib,
      startSignIn: startBrowserSignIn,
      openInBrowser,
      agent: chooseAgent(process.env, command.agent, addedKeys),
      runAgent: (launch, task) =>
        runLaunchedAgent(launch, task, (key) =>
          environmentWith(settings.configDir, key, process.env),
        ),
      // Every runner on this computer, the desktop app's too, takes its turns from the same folder.
      turns: turnsOnThisComputer({
        settings: () => readAgentsSettings(agentsFile(settings.configDir)),
        folder: turnsFolder(settings.configDir),
      }),
      spending,
      keys: keyRing(keys, spending),
      hostCribTools: (who, errands, readSources) =>
        hostTools("punktown", cribToolsOn(firebase.db, who, errands, readSources)),
      signIntoPlugins: signIns.attach,
      relayPlugins: createPluginRelay({ host: hostTools }),
      readPlugins: createSourceReader({ signIntoPlugins: signIns.attach }),
      // Crewmates' worktrees are this computer's own, beside its other settings.
      crew: {
        size: command.crew,
        workplace: worktreesOf(
          checkout.path,
          join(settings.configDir, "worktrees", checkout.home),
          terminalMachine,
        ),
      },
      checkoutPlace: checkoutPlaceOf(checkout.path),
      undo: undoIn(checkout.path, terminalMachine),
      merge: mergeIn(checkout.path, terminalMachine),
      queue: command.task,
      refresh: command.refresh,
      chats: command.chats,
      chatFolder,
    },
    (step) => {
      latest.step = step;
      app.rerender(<TerminalScreen onAnswer={onAnswer} onSteer={onSteer} step={step} />);

      if (finalSteps.has(step.kind)) {
        app.unmount();
      }
    },
  );

  latest.session = session;
  process.once("SIGINT", () => app.unmount());
  await app.waitUntilExit();
  await session.stop();

  return latest.step.kind === "failed" || latest.step.kind === "whichCrib" ? 1 : 0;
};

// Firebase keeps connections open, so the process is ended once the runner has left.
run(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
