/**
 * A coding agent the terminal knows how to start. Every one speaks the Agent
 * Client Protocol and is fetched with `npx` the first time it runs, so only
 * the agent someone uses is ever downloaded. Versions are pinned to the ones
 * Cribbit was tried with.
 */
export type KnownAgent = {
  readonly id: string;
  readonly label: string;
  readonly launch: readonly string[];
  /** The environment variables holding its API key, any one of which will do. */
  readonly keys: readonly string[];
};

export const knownAgents: readonly KnownAgent[] = [
  {
    id: "claude",
    label: "Claude",
    launch: ["npx", "-y", "@agentclientprotocol/claude-agent-acp@0.115"],
    keys: ["ANTHROPIC_API_KEY"],
  },
  {
    id: "codex",
    label: "Codex",
    launch: ["npx", "-y", "@zed-industries/codex-acp@0.16"],
    keys: ["OPENAI_API_KEY", "CODEX_API_KEY"],
  },
  {
    id: "gemini",
    label: "Gemini",
    launch: ["npx", "-y", "@google/gemini-cli@0.72", "--acp"],
    keys: ["GEMINI_API_KEY", "GOOGLE_API_KEY"],
  },
  // Qwen Code talks to any OpenAI-compatible provider (DeepSeek, OpenRouter, a
  // local model), set up as Qwen Code reads it, so it is only ever chosen.
  {
    id: "qwen",
    label: "Qwen Code",
    launch: ["npx", "-y", "@qwen-code/qwen-code@0.29", "--acp"],
    keys: [],
  },
];

/** The agent this terminal runs tasks with, or why it has none. */
export type AgentChoice =
  | { readonly kind: "chosen"; readonly label: string; readonly launch: readonly string[] }
  | { readonly kind: "none"; readonly reason: string };

const ids = knownAgents.map(({ id }) => id).join(", ");

/**
 * Which agent runs this checkout's tasks. `CRIBBIT_AGENT_COMMAND` starts any
 * ACP agent at all; otherwise `requested` (from `--agent` or `CRIBBIT_AGENT`)
 * names a known one; otherwise the first known agent whose API key is set.
 * Without any, tasks wait, and the terminal says how to set one up.
 */
export const chooseAgent = (env: NodeJS.ProcessEnv, requested?: string): AgentChoice => {
  const command = env.CRIBBIT_AGENT_COMMAND?.trim().split(/\s+/).filter(Boolean) ?? [];

  if (command.length > 0) {
    return { kind: "chosen", label: command.join(" "), launch: command };
  }

  const wanted = requested ?? env.CRIBBIT_AGENT;

  if (wanted !== undefined) {
    const known = knownAgents.find(({ id }) => id === wanted);

    return known === undefined
      ? { kind: "none", reason: `There's no agent called "${wanted}". Choose one of ${ids}.` }
      : { kind: "chosen", label: known.label, launch: known.launch };
  }

  const keyed = knownAgents.find(({ keys }) => keys.some((key) => Boolean(env[key]?.trim())));

  return keyed === undefined
    ? {
        kind: "none",
        reason:
          "No agent is set up to run tasks. Set ANTHROPIC_API_KEY, OPENAI_API_KEY or GEMINI_API_KEY, " +
          `choose one with --agent (${ids}), or run any ACP agent with CRIBBIT_AGENT_COMMAND.`,
      }
    : { kind: "chosen", label: keyed.label, launch: keyed.launch };
};
