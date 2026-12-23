import type { AgentCapabilities, SystemPrompt } from "@agentclientprotocol/sdk";

import type { AgentTask } from "./agentTask";

/** What a session is opened with to have its agent be someone, and what its prompts open with. */
export type SessionRole = {
  readonly setup: {
    readonly systemPrompt?: SystemPrompt;
    readonly _meta?: Record<string, unknown>;
  };
  /** Goes ahead of each task's prompt, for an agent that takes no system prompt; empty otherwise. */
  readonly lead: string;
};

/**
 * Leaves Claude's own tools off, and any servers its person set up for
 * themselves, which would be a way round the village. Other agents pass over
 * what's under another's name, so it's safe to send them all.
 */
const ownToolsOff = { claudeCode: { options: { tools: [], strictMcpConfig: true } } };

/**
 * Has a task's agent be who its critter is. An agent that takes a system
 * prompt gets the role as one: beside its own where it works with its own
 * tools, which its own explains, and in place of it where it has the
 * village's alone and the agent allows that, so a critter that looks after a
 * calendar isn't told it's there to write code. Any other agent is told at
 * the head of its prompt, which is the closest it has.
 */
export const sessionRole = (
  capabilities: AgentCapabilities | undefined,
  { role, villageToolsOnly }: Pick<AgentTask, "role" | "villageToolsOnly">,
): SessionRole => {
  const offered = capabilities?.sessionCapabilities?.systemPrompt ?? null;
  const said = role ?? "";
  const mode = villageToolsOnly === true && offered?.mode?.override != null ? "override" : "append";

  return {
    setup: {
      ...(said !== "" && offered !== null
        ? { systemPrompt: { mode, content: [{ type: "text", text: said }] } }
        : {}),
      ...(villageToolsOnly === true ? { _meta: ownToolsOff } : {}),
    },
    lead: said !== "" && offered === null ? `${said}\n\n` : "",
  };
};
