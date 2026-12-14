import { createContext, useContext } from "react";

import type { AgentOutcome, AgentTask } from "@cribbit/crib/agents";
import type { CribToolsFor, HostedTools } from "@cribbit/crib/tools";

/**
 * What the desktop app can do on the computer it runs on, which a browser tab
 * can't: find a checkout, start an agent in it, and let that agent reach the
 * crib's tools. It is how the desktop app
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
  /**
   * Hosts the crib's tools here for the agent working for `who.critterId`,
   * as the terminal does for its own, and says how the agent reaches them.
   */
  readonly hostCribTools: (who: CribToolsFor) => Promise<HostedTools>;
};

/** This computer, in the desktop app; `null` in a browser tab. */
export const ThisComputerContext = createContext<ThisComputer | null>(null);

/** This computer, or `null` where the web app can't reach it, as in a browser tab. */
export const useThisComputer = (): ThisComputer | null => {
  return useContext(ThisComputerContext);
};
