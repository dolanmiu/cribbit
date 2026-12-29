/**
 * A coding agent Cribbit knows how to start. Every one speaks the Agent
 * Client Protocol and is fetched with `npx` the first time it runs, so only
 * the agent someone uses is ever downloaded. Versions are pinned to the ones
 * Cribbit was tried with, and shared so the terminal and the desktop app start
 * the same ones.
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

/** The known agent `launch` starts, or `null` for one of the person's own. */
export const agentStartedBy = (launch: readonly string[]): KnownAgent | null =>
  knownAgents.find((known) => known.launch.join(" ") === launch.join(" ")) ?? null;

/** The agent a runner runs tasks with, or why it has none. */
export type AgentChoice =
  | { readonly kind: "chosen"; readonly label: string; readonly launch: readonly string[] }
  | { readonly kind: "none"; readonly reason: string };

/** An agent a runner has to start. */
export type ChosenAgent = Extract<AgentChoice, { readonly kind: "chosen" }>;

/** The agent that does a task, and whether the task asked for it rather than leaving it to the checkout. */
export type TaskAgent = ChosenAgent & { readonly asked: boolean };

/**
 * The agent that does `task`. Some tasks suit a cheaper or faster agent than
 * their checkout's, others a stronger one, so a task may ask for one Cribbit
 * knows by name; one it doesn't know, perhaps from a newer Cribbit, is left
 * to the checkout's agent rather than holding the work up.
 */
export const agentFor = (
  task: { readonly agent: string | null },
  checkout: ChosenAgent,
): TaskAgent => {
  const asked = knownAgents.find(({ id }) => id === task.agent);

  return asked === undefined
    ? { ...checkout, asked: false }
    : { kind: "chosen", label: asked.label, launch: asked.launch, asked: true };
};
