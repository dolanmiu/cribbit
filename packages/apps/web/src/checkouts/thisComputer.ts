import type { McpServer } from "@agentclientprotocol/sdk";
import { createContext, useContext } from "react";

import type { AgentOutcome, AgentTask, AgentTurns, Machine, SignedIn } from "@punktown/crib/agents";
import type { KeyStore } from "@punktown/crib/keys";
import type { ReadPlugins, RelayPlugins } from "@punktown/crib/plugins";
import type { SpendLedger } from "@punktown/crib/spending";
import type { HostCribTools } from "@punktown/crib/tools";

/** Where this computer stands with one of the crib's plugins. */
export type PluginStanding = "signedIn" | "needsSignIn" | "needsNone";

/**
 * Signing this computer in to the crib's plugins, for its agents, as
 * `punktown plugins sign-in` does in a terminal: each sign-in is this
 * computer's own, shared with its terminals, and never goes to the crib.
 */
export type PluginSignInsHere = {
  /** Whether this computer is signed in to the plugin at `url`, or needs to be. */
  readonly standing: (url: string) => Promise<PluginStanding>;
  /** Signs in through the person's browser, settling once they're back, or why not. */
  readonly signIn: (url: string) => Promise<void>;
  /** Forgets this computer's sign-in, its terminals' too. */
  readonly signOut: (url: string) => Promise<void>;
};

/**
 * What the desktop app can do on the computer it runs on, which a browser tab
 * can't: find a checkout, start an agent in it, let that agent reach the
 * crib's tools, run git there to measure what the agent did, and keep a
 * task's worktree and open its pull request. It is how the desktop app
 * runs the critters that live in this computer's checkouts, as the terminal
 * does. A browser tab has none of it, so it only runs critters with no home.
 */
export type ThisComputer = {
  /**
   * This computer's id, the one the terminal keeps, so a checkout's critter
   * is the same one whichever of the two runs it.
   */
  readonly machineId: () => Promise<string>;
  /** Asks the person for a checkout, and gives its top folder, or `null` if they think better of it. */
  readonly chooseCheckout: () => Promise<string | null>;
  /** Runs one task with the agent `launch` starts, in the task's checkout. */
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /** Hosts the crib's tools here for a checkout's agent, as the terminal does for its own. */
  readonly hostCribTools: HostCribTools;
  /**
   * The crib's plugins as an agent gets them on this computer: those signed
   * in to here, the terminal's sign-ins included, with their tokens, and
   * those that need someone to sign in left out.
   */
  readonly signIntoPlugins: (servers: readonly McpServer[]) => Promise<SignedIn>;
  /** Passes the plugins on to a checkout's agent through its critter, as the terminal does. */
  readonly relayPlugins: RelayPlugins;
  /** Reads the plugins from here for the views its critters build, with no agent. */
  readonly readPlugins: ReadPlugins;
  /** Signs this computer in to and out of the crib's plugins, for its agents. */
  readonly pluginSignIns: PluginSignInsHere;
  /**
   * Git, `gh`, files and setup commands, so a task's report says what git
   * shows it did, and work asking for a pull request is done in a worktree
   * of its own and opened as one, as the terminal does.
   */
  readonly machine: Machine;
  /** The folder the worktrees of the checkout whose critter is `home` go in, the terminal's own. */
  readonly worktreesFolder: (home: string) => Promise<string>;
  /** The empty folder agents chat from on the bench, the terminal's own, made if need be. */
  readonly chatFolder: () => Promise<string>;
  /**
   * This computer's turns to run an agent, shared with every terminal on it,
   * so the limit someone sets holds for them all. Each task waits for one.
   */
  readonly turns: AgentTurns;
  /** The API keys added on this computer, for its agents and its terminals' to use. */
  readonly keys: KeyStore;
  /** What every agent on this computer has cost, its terminals' included, call by call. */
  readonly spending: SpendLedger;
  /** How many agents may work at once on this computer, `null` for any number. */
  readonly agentsAtOnce: () => Promise<number | null>;
  /** Sets how many agents may work at once, for every runner here from its next task. */
  readonly setAgentsAtOnce: (atOnce: number | null) => Promise<void>;
};

/** This computer, in the desktop app; `null` in a browser tab. */
export const ThisComputerContext = createContext<ThisComputer | null>(null);

/** This computer, or `null` where the web app can't reach it, as in a browser tab. */
export const useThisComputer = (): ThisComputer | null => {
  return useContext(ThisComputerContext);
};
