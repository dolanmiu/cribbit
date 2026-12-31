import type { TakesKey } from "../keys/keyUse";

/**
 * A coding agent PunkTown knows how to start. Every one speaks the Agent
 * Client Protocol and is fetched with `npx` the first time it runs, so only
 * the agent someone uses is ever downloaded. Versions are pinned to the ones
 * PunkTown was tried with, and shared so the terminal and the desktop app start
 * the same ones.
 */
export type KnownAgent = {
  readonly id: string;
  readonly label: string;
  readonly launch: readonly string[];
  /** The environment variables holding its API key, any one of which will do. */
  readonly keys: readonly string[];
  /** How it's given a key added to PunkTown, or `null` for one that can't be yet. */
  readonly takesKey: TakesKey | null;
  /**
   * The mode it's kept in so that it asks before it changes anything, for an
   * agent that starts out deciding for itself, or `null` for one that asks.
   */
  readonly asksIn: string | null;
};

/**
 * What Codex reads in the folder a key of its own gets. It holds its sign-in
 * in memory, and keeps the key out of the copy it makes of its shell and out
 * of the commands it runs, so the key is only ever in PunkTown's own file.
 */
const codexConfig = `cli_auth_credentials_store = "ephemeral"

[features]
shell_snapshot = false

[shell_environment_policy]
exclude = ["CODEX_API_KEY"]
`;

export const knownAgents: readonly KnownAgent[] = [
  {
    id: "claude",
    label: "Claude",
    launch: ["npx", "-y", "@agentclientprotocol/claude-agent-acp@0.115"],
    keys: ["ANTHROPIC_API_KEY"],
    takesKey: {
      variable: "ANTHROPIC_API_KEY",
      // Claude Code uses any of these ahead of a key, and a key ahead of a sign-in.
      without: [
        "ANTHROPIC_AUTH_TOKEN",
        "CLAUDE_CODE_USE_BEDROCK",
        "CLAUDE_CODE_USE_VERTEX",
        "CLAUDE_CODE_USE_FOUNDRY",
      ],
      sets: {},
      home: null,
      countsIn: "USD",
    },
    asksIn: null,
  },
  {
    id: "codex",
    label: "Codex",
    launch: ["npx", "-y", "@agentclientprotocol/codex-acp@2.18"],
    // It would take a key from the shell only by signing the person's own Codex in with it for good.
    keys: [],
    takesKey: {
      variable: "CODEX_API_KEY",
      // Any of these could have it use another key, or another provider.
      without: ["OPENAI_API_KEY", "CODEX_ACCESS_TOKEN", "CODEX_CONFIG", "MODEL_PROVIDER"],
      sets: { DEFAULT_AUTH_REQUEST: '{"methodId":"api-key"}' },
      home: { variable: "CODEX_HOME", files: { "config.toml": codexConfig } },
      countsIn: "tokens",
    },
    // Left alone, it edits files unasked, and has another agent answer what it would ask.
    asksIn: "read-only",
  },
  {
    id: "gemini",
    label: "Gemini",
    launch: ["npx", "-y", "@google/gemini-cli@0.72", "--acp"],
    keys: ["GEMINI_API_KEY", "GOOGLE_API_KEY"],
    takesKey: {
      variable: "GEMINI_API_KEY",
      without: [],
      sets: {},
      // It uses whichever way in its settings name, however its key is set.
      home: {
        variable: "GEMINI_CLI_HOME",
        files: {
          ".gemini/settings.json": '{"security":{"auth":{"selectedType":"gemini-api-key"}}}',
        },
      },
      countsIn: "tokens",
    },
    asksIn: null,
  },
  // Qwen Code talks to any OpenAI-compatible provider (DeepSeek, OpenRouter, a
  // local model), set up as Qwen Code reads it, so it is only ever chosen.
  {
    id: "qwen",
    label: "Qwen Code",
    launch: ["npx", "-y", "@qwen-code/qwen-code@0.29", "--acp"],
    keys: [],
    takesKey: null,
    asksIn: null,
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
 * their checkout's, others a stronger one, so a task may ask for one PunkTown
 * knows by name; one it doesn't know, perhaps from a newer PunkTown, is left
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
