import { limits } from "@cribbit/models";

/** What someone asked the terminal app to do, read from its arguments. */
export type Command =
  | { readonly kind: "run"; readonly agent?: string; readonly task?: string }
  | { readonly kind: "signOut" }
  | { readonly kind: "help" }
  | { readonly kind: "wrong"; readonly message: string };

export const usage = `Usage: cribbit [--agent <name>] ["a task for this checkout's critter"]
       cribbit sign-out

  cribbit                 Connect this checkout to your crib and run its critter
  cribbit "fix the test"  Give the critter a task, and run it
  --agent <name>          The agent to work with: claude, codex, gemini or qwen
  cribbit sign-out        Sign this computer's terminal out of Cribbit

An agent needs its API key set (ANTHROPIC_API_KEY, OPENAI_API_KEY or
GEMINI_API_KEY). CRIBBIT_AGENT_COMMAND runs any agent that speaks the Agent
Client Protocol instead.`;

/**
 * Reads the terminal app's arguments. Anything that isn't an option is the
 * task, so `cribbit fix the flaky test` works without quotes.
 */
export function readCommand(args: readonly string[]): Command {
  if (args[0] === "sign-out") {
    return args.length === 1 ? { kind: "signOut" } : { kind: "wrong", message: usage };
  }

  if (args.includes("--help") || args.includes("-h")) {
    return { kind: "help" };
  }

  const at = args.indexOf("--agent");
  const agent = at === -1 ? undefined : args[at + 1];

  if (at !== -1 && (agent === undefined || agent.startsWith("-"))) {
    return { kind: "wrong", message: "Say which agent after --agent, such as --agent claude." };
  }

  const words = args.filter((_word, index) => at === -1 || (index !== at && index !== at + 1));
  const unknown = words.find((word) => word.startsWith("--"));

  if (unknown !== undefined) {
    return { kind: "wrong", message: `There's no ${unknown} option.\n\n${usage}` };
  }

  const task = words.join(" ").trim();

  if (task.length > limits.title) {
    return { kind: "wrong", message: `Keep the task to ${limits.title} characters.` };
  }

  return { kind: "run", agent, task: task.length > 0 ? task : undefined };
}
