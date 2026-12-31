import type { McpServer } from "@agentclientprotocol/sdk";

import type { AgentActivity, PermissionAnswer, SpendCost } from "@punktown/models";

import type { AgentKey } from "../keys/agentKeys";
import type { AgentSpend } from "./spending";

/** What an agent asks the person before it acts, and the answers it offers. */
export type PermissionQuestion = {
  /** What the agent wants to do, as the agent puts it. */
  readonly action: string;
  /** What would actually run or change, such as the command, or `null` when the step says none. */
  readonly detail: string | null;
  /** Whether the agent offers to allow this just once. */
  readonly canOnce: boolean;
  /** Whether the agent offers to stop asking about this for the rest of the task. */
  readonly canAlways: boolean;
};

export type { PermissionAnswer } from "@punktown/models";

/**
 * Messages people send an agent while it works, to change its course
 * without stopping it, such as "use the v2 API instead".
 */
export type Inbox = {
  /** Hears each message, from the first, until the function it returns is called. */
  readonly listen: (hear: (message: string) => void) => () => void;
};

/**
 * One task for an agent to work through in a checkout. Any kind of agent runs
 * it the same way, so the rest of the terminal never knows which one it is.
 */
export type AgentTask = {
  readonly prompt: string;
  readonly cwd: string;
  /** Tools the agent is given for the task, such as the crib's own. */
  readonly mcpServers: readonly McpServer[];
  /** Aborts the task, as leaving the terminal or losing the critter does. */
  readonly signal: AbortSignal;
  /**
   * Asks the person, and waits for their answer. A task stopped while it
   * asks has no answer; whatever this resolves with then goes unused.
   */
  readonly ask: (question: PermissionQuestion) => Promise<PermissionAnswer>;
  /** Tells the person what the agent is doing, one line at a time. */
  readonly report: (line: string) => void;
  /** Tells the meadow what kind of step the agent is taking, so its critter can show it. */
  readonly act: (activity: AgentActivity) => void;
  /**
   * Called with everything the agent sends as it works, words and steps
   * alike, so its runner can tell an agent at work from one gone quiet.
   */
  readonly heard?: () => void;
  /** What people tell the agent as it works, for a task someone can steer. */
  readonly messages?: Inbox;
  /**
   * Whether the task only looks into something, such as why the build is
   * slow: its agent is kept from editing files or running commands.
   */
  readonly onlyLooks?: boolean;
  /** Who the critter doing it is, as its agent's system prompt; left out, the agent is as it comes. */
  readonly role?: string;
  /**
   * Whether the agent works through `mcpServers` alone, with its own tools
   * for files and commands left off, as a critter at a writing desk does.
   */
  readonly villageToolsOnly?: boolean;
  /**
   * Whether it's worth only a little thought, such as what to say in a chat,
   * so an agent with a say in how hard it thinks thinks less.
   */
  readonly thinksLittle?: boolean;
  /**
   * The conversation an earlier try at the work had, for this try to pick
   * up where its agent can, and what to tell the agent then in place of
   * `prompt`, which says all a fresh agent needs to know.
   */
  readonly resume?: {
    readonly sessionId: string;
    readonly prompt: string;
    /** What the conversation had cost by then, so this try counts only its own work. */
    readonly spentBefore: SpendCost | null;
  };
  /**
   * The API key it's to use, `null` for the agent's own sign-in, or left out
   * where none has been chosen yet.
   */
  readonly key?: AgentKey | null;
  /**
   * The agent's own mode it must be in, so that it asks before it changes
   * anything. One that can't be put in it isn't given the task. Left out or
   * `null`, it works in whichever mode it starts in.
   */
  readonly asksIn?: string | null;
  /** Hears the session the agent works in, as it opens, so another try can pick it up. */
  readonly onSession?: (sessionId: string) => void;
};

/** How a task ended, said the way the terminal shows it. */
export type AgentOutcome = {
  readonly ok: boolean;
  readonly summary: string;
  /**
   * Everything the agent said after its last step, as it said it, when it
   * finished, or as far as it got when it stopped: a chat line is all of it,
   * where a task's summary is cut short and says "Done." for silence.
   */
  readonly said?: string;
  /** What the agent says its work cost, for a task that got as far as a prompt. */
  readonly spent?: AgentSpend;
};
