import { createContext, useContext } from "react";

import type { KnownAgent, WorkState } from "@punktown/crib/agents";
import type { KeyStore } from "@punktown/crib/keys";
import type { SpendLedger } from "@punktown/crib/spending";

import type { BeyondTasks } from "./rememberedCheckouts";
import type { PluginSignInsHere } from "./thisComputer";
import type { HereCheckout } from "./useCheckoutRunner";

/** What came of asking the person for a checkout to run. */
export type AddedCheckout = "added" | "already" | "cancelled";

/**
 * The checkouts on this computer whose critters the desktop app runs in the
 * open crib, and the agent their tasks run with.
 */
export type Checkouts = {
  /** Each checkout, once its critter is worked out. */
  readonly list: readonly HereCheckout[];
  /** What each critter's agent is up to, by its id: a checkout's own critter's is its home. */
  readonly work: Readonly<Record<string, WorkState>>;
  /** Why no checkout can run here, if none can. */
  readonly problem: string | null;
  readonly agent: KnownAgent;
  /** Chooses the agent for every checkout here, from its next task. */
  readonly chooseAgent: (id: string) => void;
  /** Asks the person for a checkout, and runs its critter from now on. */
  readonly add: () => Promise<AddedCheckout>;
  /** Stops running the checkout at `path`. Its critter stays, waiting for its terminal. */
  readonly remove: (path: string) => void;
  /**
   * Sets how many critters the checkout at `path` houses, each an agent at
   * work at once, as the terminal's `--crew` does. Its crew starts again.
   */
  readonly setCrew: (path: string, crew: number) => void;
  /**
   * How many agents may work at once on this computer, `null` for any
   * number, as the terminal keeps it; `undefined` until it's read.
   */
  readonly atOnce: number | null | undefined;
  /** Sets how many agents may work at once, for every runner here, the terminal's too. */
  readonly limitAgents: (atOnce: number | null) => Promise<void>;
  /** What the agents here do beyond their tasks. */
  readonly beyondTasks: BeyondTasks;
  /** Changes what the agents here do beyond their tasks, with no task cut short. */
  readonly setBeyondTasks: (beyond: BeyondTasks) => void;
  /** The API keys the agents on this computer use, its terminals' too. */
  readonly keys: KeyStore;
  /** What every agent on this computer has cost, its terminals' included. */
  readonly spending: Pick<SpendLedger, "read">;
  /** Signing this computer in to the crib's plugins, for the agents here. */
  readonly plugins: PluginSignInsHere;
};

export const CheckoutsContext = createContext<Checkouts | null>(null);

/** This computer's checkouts, or `null` where nothing can run them, as in a browser tab. */
export const useCheckouts = (): Checkouts | null => {
  return useContext(CheckoutsContext);
};
