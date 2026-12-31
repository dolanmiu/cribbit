import { type AgentChoice, knownAgents } from "@punktown/crib/agents";
import type { AgentKey } from "@punktown/crib/keys";

const ids = knownAgents.map(({ id }) => id).join(", ");

/**
 * Which agent runs this checkout's tasks. `PUNKTOWN_AGENT_COMMAND` starts any
 * ACP agent at all; otherwise `requested` (from `--agent` or `PUNKTOWN_AGENT`)
 * names a known one; otherwise the agent of the first key added here
 * (`punktown keys`); otherwise the first known agent whose API key is set.
 * Without any, tasks wait, and the terminal says how to set one up.
 */
export const chooseAgent = (
  env: NodeJS.ProcessEnv,
  requested?: string,
  added: readonly AgentKey[] = [],
): AgentChoice => {
  const command = env.PUNKTOWN_AGENT_COMMAND?.trim().split(/\s+/).filter(Boolean) ?? [];

  if (command.length > 0) {
    return { kind: "chosen", label: command.join(" "), launch: command };
  }

  const wanted = requested ?? env.PUNKTOWN_AGENT;

  if (wanted !== undefined) {
    const known = knownAgents.find(({ id }) => id === wanted);

    return known === undefined
      ? { kind: "none", reason: `There's no agent called "${wanted}". Choose one of ${ids}.` }
      : { kind: "chosen", label: known.label, launch: known.launch };
  }

  const keyed =
    knownAgents.find(({ id }) => id === added[0]?.agent) ??
    knownAgents.find(({ keys }) => keys.some((key) => Boolean(env[key]?.trim())));

  return keyed === undefined
    ? {
        kind: "none",
        reason:
          "No agent is set up to run tasks. Add an API key with punktown keys add, set " +
          "ANTHROPIC_API_KEY or GEMINI_API_KEY, " +
          `choose one with --agent (${ids}), or run any ACP agent with PUNKTOWN_AGENT_COMMAND.`,
      }
    : { kind: "chosen", label: keyed.label, launch: keyed.launch };
};
