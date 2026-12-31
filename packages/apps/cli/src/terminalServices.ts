import type { McpServer } from "@agentclientprotocol/sdk";
import type { Firestore } from "firebase/firestore";

import type {
  AgentChoice,
  AgentOutcome,
  AgentTask,
  AgentTurns,
  MergeWork,
  SignedIn,
  UndoWork,
  Workplaces,
} from "@punktown/crib/agents";
import type { KeyRing } from "@punktown/crib/keys";
import type { ReadPlugins, RelayPlugins } from "@punktown/crib/plugins";
import type { SpendLedger } from "@punktown/crib/spending";
import type { HostCribTools } from "@punktown/crib/tools";

import type { BrowserSignIn } from "./account/browserSignIn";
import type { TerminalAccounts } from "./account/terminalAccounts";
import type { Checkout } from "./home/checkout";

/** Everything the terminal reaches outside itself, so tests can stand in for each. */
export type TerminalServices = {
  readonly accounts: TerminalAccounts;
  readonly db: Firestore;
  readonly webUrl: string;
  readonly checkout: Checkout;
  /** Which of their cribs to run, by name or id, as `--crib` said it. */
  readonly crib?: string;
  readonly startSignIn: (webUrl: string) => Promise<BrowserSignIn>;
  readonly openInBrowser: (url: string) => void;
  /** The agent that works through the critter's tasks, or why there is none. */
  readonly agent: AgentChoice;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /**
   * This computer's turns to run an agent, shared with every other runner on
   * it, which each task waits for. Left out, every task starts when it's next.
   */
  readonly turns?: AgentTurns;
  /** This computer's record of what its agents cost, which each call is written down in. */
  readonly spending?: Pick<SpendLedger, "add">;
  /** The API keys added on this computer, which its agents use while each has some of its quota left. */
  readonly keys?: KeyRing;
  /** Hosts the crib's tools here for the critter's agent, as `HostCribTools` says. */
  readonly hostCribTools: HostCribTools;
  /**
   * The crib's plugins with this computer's sign-ins to them, and those
   * left out until someone signs in. Leave it out to hand them on as they are.
   */
  readonly signIntoPlugins?: (servers: readonly McpServer[]) => Promise<SignedIn>;
  /** Passes the plugins on to agents through their critters, which walk to where each is used. */
  readonly relayPlugins: RelayPlugins;
  /** Reads the plugins from here for the views its critters build, with no agent. */
  readonly readPlugins: ReadPlugins;
  /**
   * How many critters live in the checkout, each an agent at work at once,
   * and where the crewmates past its own critter do each task, apart from
   * the checkout. Left out, the checkout's own critter works alone.
   */
  readonly crew?: { readonly size: number; readonly workplace: Workplaces };
  /**
   * The checkout itself, as where its own critter does each task, measuring
   * what each did with git for its report. Left out, its reports say only
   * what its agent said.
   */
  readonly checkoutPlace?: Workplaces;
  /** Takes a task's changes back in the checkout, when someone in the meadow asks. */
  readonly undo?: UndoWork;
  /** Merges accepted work's pull request, in a crib that merges accepted work. */
  readonly merge?: MergeWork;
  /** A task to add to the least busy crewmate's queue once the terminal is in the crib. */
  readonly queue?: string;
  /**
   * Whether to queue the critter's agent a task to look each hook it wired up
   * again when it comes due. Each is an agent's turn, which costs tokens.
   */
  readonly refresh: boolean;
  /**
   * Whether the critter's agent chats with its neighbours' on its social
   * breaks. Each line is an agent's turn, which costs tokens.
   */
  readonly chats: boolean;
  /** An empty folder the agent chats from, and works from at a writing desk, so it has nothing to look at. */
  readonly chatFolder: string;
};
