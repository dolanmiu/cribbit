import { limits } from "@cribbit/models";

/** What someone asked the terminal app to do, read from its arguments. */
export type Command =
  | {
      readonly kind: "run";
      readonly agent?: string;
      readonly task?: string;
      /** Whether to look the critter's wired-up hooks up again as they come due. */
      readonly refresh: boolean;
      /** Whether the critter's agent chats with its neighbours' on a break. */
      readonly chats: boolean;
    }
  | { readonly kind: "signOut" }
  | { readonly kind: "mcp"; readonly cribId: string; readonly critterId: string }
  | { readonly kind: "help" }
  | { readonly kind: "wrong"; readonly message: string };

export const usage = `Usage: cribbit [--agent <name>] ["a task for this checkout's critter"]
       cribbit sign-out

  cribbit                 Connect this checkout to your crib and run its critter
  cribbit "fix the test"  Give the critter a task, and run it
  --agent <name>          The agent to work with: claude, codex, gemini or qwen
  --no-refresh            Don't queue tasks to look wired-up furniture up again
  --no-chats              Don't let the critter's agent chat on its breaks
  cribbit sign-out        Sign this computer's terminal out of Cribbit
  cribbit mcp --crib <id> --critter <id>
                          Serve the crib's tools to an agent over MCP (the
                          terminal starts this for its critter's agent)

An agent needs its API key set (ANTHROPIC_API_KEY, OPENAI_API_KEY or
GEMINI_API_KEY). CRIBBIT_AGENT_COMMAND runs any agent that speaks the Agent
Client Protocol instead. Chats and looking hooks up again are agent turns as
well, which cost tokens.`;

/** Options that turn something off, and take no value. */
const switches = ["--no-refresh", "--no-chats"];

/** Reads `cribbit mcp`'s arguments: which crib, and which critter's agent it serves. */
const mcpCommand = (args: readonly string[]): Command => {
  const valueOf = (option: string): string | undefined => {
    const at = args.indexOf(option);
    const value = at === -1 ? undefined : args[at + 1];

    return value === undefined || value.startsWith("-") ? undefined : value;
  };
  const cribId = valueOf("--crib");
  const critterId = valueOf("--critter");

  return cribId === undefined || critterId === undefined || args.length !== 4
    ? {
        kind: "wrong",
        message: "Say which crib and critter: cribbit mcp --crib <id> --critter <id>",
      }
    : { kind: "mcp", cribId, critterId };
};

/**
 * Reads the terminal app's arguments. Anything that isn't an option is the
 * task, so `cribbit fix the flaky test` works without quotes.
 */
export const readCommand = (args: readonly string[]): Command => {
  if (args[0] === "sign-out") {
    return args.length === 1 ? { kind: "signOut" } : { kind: "wrong", message: usage };
  }

  if (args[0] === "mcp") {
    return mcpCommand(args.slice(1));
  }

  if (args.includes("--help") || args.includes("-h")) {
    return { kind: "help" };
  }

  const at = args.indexOf("--agent");
  const agent = at === -1 ? undefined : args[at + 1];

  if (at !== -1 && (agent === undefined || agent.startsWith("-"))) {
    return { kind: "wrong", message: "Say which agent after --agent, such as --agent claude." };
  }

  const words = args.filter(
    (word, index) => !switches.includes(word) && (at === -1 || (index !== at && index !== at + 1)),
  );
  const unknown = words.find((word) => word.startsWith("--"));

  if (unknown !== undefined) {
    return { kind: "wrong", message: `There's no ${unknown} option.\n\n${usage}` };
  }

  const task = words.join(" ").trim();

  if (task.length > limits.title) {
    return { kind: "wrong", message: `Keep the task to ${limits.title} characters.` };
  }

  return {
    kind: "run",
    agent,
    task: task.length > 0 ? task : undefined,
    refresh: !args.includes("--no-refresh"),
    chats: !args.includes("--no-chats"),
  };
};
