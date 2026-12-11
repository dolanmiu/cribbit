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

/** The agent a runner runs tasks with, or why it has none. */
export type AgentChoice =
  | { readonly kind: "chosen"; readonly label: string; readonly launch: readonly string[] }
  | { readonly kind: "none"; readonly reason: string };
