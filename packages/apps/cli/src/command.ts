import { largestCrew } from "@punktown/crib";
import { isMonth } from "@punktown/crib/spending";
import { limits } from "@punktown/models";

import { mostAgentsAtOnce } from "./agents/agentTurns";
import type { KeysAction } from "./keys/keysCommand";
import { readKeysCommand } from "./keys/readKeysCommand";

/** What someone asked the terminal app to do, read from its arguments. */
export type Command =
  | {
      readonly kind: "run";
      readonly agent?: string;
      /** Which of their cribs to run, by name or id, for someone in more than one. */
      readonly crib?: string;
      readonly task?: string;
      /** Whether to look the critter's wired-up hooks up again as they come due. */
      readonly refresh: boolean;
      /** Whether the critter's agent chats with its neighbours' on a break. */
      readonly chats: boolean;
      /** How many critters live in the checkout, each an agent at work at once. */
      readonly crew: number;
    }
  | { readonly kind: "signOut" }
  | { readonly kind: "plugins"; readonly action: "list" }
  | {
      readonly kind: "plugins";
      readonly action: "signIn" | "signOut";
      /** The plugin's name in the crib, or its address. */
      readonly plugin: string;
    }
  | { readonly kind: "mcp"; readonly cribId: string; readonly critterId: string }
  | {
      readonly kind: "agents";
      /** How many agents this computer may run at once, `null` for any number; left out to say. */
      readonly atOnce?: number | null;
    }
  | {
      readonly kind: "spending";
      /** The month to add up, such as `2026-11`; left out for this one. */
      readonly month?: string;
    }
  | ({ readonly kind: "keys" } & KeysAction)
  | { readonly kind: "help" }
  | { readonly kind: "wrong"; readonly message: string };

export const usage = `Usage: punktown [--agent <name>] [--crib <name>] ["a task for this checkout's critter"]
       punktown sign-out

  punktown                Connect this checkout to your crib and run its critter
  punktown "fix a test"   Give the critter a task, and run it
  --agent <name>          The agent to work with: claude, codex, gemini or qwen
  --crib <name>           The crib to run the critter in, for someone in more
                          than one: its name, or its id if two share a name
  --no-refresh            Don't queue tasks to look wired-up furniture up again
  --no-chats              Don't let the critter's agent chat on its breaks
  --crew <n>              Run a crew of up to ${largestCrew} critters in this git checkout,
                          each an agent at work at once; crewmates work in
                          git worktrees of their own, on a branch per task
  punktown sign-out       Sign this computer's terminal out of PunkTown, and of
                          every plugin
  punktown plugins        List your cribs' plugins, and which need signing in
  punktown plugins sign-in <name>
                          Sign this computer in to a plugin, such as Notion,
                          in your browser, so its agents can use it
  punktown plugins sign-out <name>
                          Forget this computer's sign-in to a plugin
  punktown agents         Say how many agents work at once on this computer
  punktown agents limit <n>
                          Let at most n agents work at once on this computer,
                          whichever checkouts and crews they're in; the rest
                          wait their turn (punktown agents limit off for any)
  punktown keys           List the API keys added here, and how far through its
                          quota for the month each is
  punktown keys add <agent> <name>
                          Add an API key for claude, codex or gemini, asking
                          for it unseen; it stays on this computer
  punktown keys quota <name> <amount>
                          Use a key for at most this much a month: dollars for
                          claude (20), tokens for the others (5M), or off
  punktown keys first <name>
                          Use a key before that agent's others
  punktown keys remove <name>
                          Forget a key
  punktown spending       Add up what this computer's agents cost this month, by
                          agent, by critter and by what they were called for
                          (punktown spending 2026-11 for another month)
  punktown mcp --crib <id> --critter <id>
                          Serve the crib's tools to an agent over MCP, for
                          wiring one up by hand (the terminal hosts them for
                          its own critter's agent)

An agent needs an API key, added with punktown keys add or set in your shell
(ANTHROPIC_API_KEY or GEMINI_API_KEY), or a sign-in of its own.
PUNKTOWN_AGENT_COMMAND runs any agent that speaks the Agent Client Protocol
instead. Chats and looking hooks up again are agent turns as well, which cost
tokens.`;

/** Options that turn something off, and take no value. */
const switches = ["--no-refresh", "--no-chats"];

/** Options that take a value, and what to say when it's missing. */
const valued = {
  "--agent": "Say which agent after --agent, such as --agent claude.",
  "--crib": 'Say which crib after --crib, such as --crib "Mossbell Meadow".',
  "--crew": "Say how many critters after --crew, such as --crew 3.",
} as const;

type ValuedOption = keyof typeof valued;

/** Where each valued option and its value sit among the arguments, or what's wrong. */
const readValues = (
  args: readonly string[],
): { values: Partial<Record<ValuedOption, string>>; taken: Set<number> } | string => {
  const values: Partial<Record<ValuedOption, string>> = {};
  const taken = new Set<number>();

  for (const option of Object.keys(valued) as ValuedOption[]) {
    const at = args.indexOf(option);

    if (at === -1) {
      continue;
    }

    const value = args[at + 1];

    if (value === undefined || value.startsWith("-") || value.trim().length === 0) {
      return valued[option];
    }

    values[option] = value.trim();
    taken.add(at).add(at + 1);
  }

  return { values, taken };
};

/** Reads `punktown mcp`'s arguments: which crib, and which critter's agent it serves. */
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
        message: "Say which crib and critter: punktown mcp --crib <id> --critter <id>",
      }
    : { kind: "mcp", cribId, critterId };
};

/** The plugin actions, by the word that asks for each. */
const pluginActions: Readonly<Record<string, "signIn" | "signOut">> = {
  "sign-in": "signIn",
  "sign-out": "signOut",
};

/** Reads `punktown plugins`' arguments: listing them, or signing in or out of one. */
const pluginsCommand = (args: readonly string[]): Command => {
  if (args.length === 0) {
    return { kind: "plugins", action: "list" };
  }

  const action = pluginActions[args[0]];
  // A name of more than one word works without quotes, as a task does.
  const plugin = args.slice(1).join(" ").trim();

  return action === undefined || plugin.length === 0
    ? { kind: "wrong", message: "Say which plugin: punktown plugins sign-in <name>" }
    : { kind: "plugins", action, plugin };
};

/** Reads `punktown agents`' arguments: saying the limit, or setting it. */
const agentsCommand = (args: readonly string[]): Command => {
  if (args.length === 0) {
    return { kind: "agents" };
  }

  const atOnce = args[1] === "off" ? null : Number(args[1]);

  return args[0] !== "limit" ||
    args.length !== 2 ||
    (atOnce !== null && !(Number.isInteger(atOnce) && atOnce >= 1 && atOnce <= mostAgentsAtOnce))
    ? {
        kind: "wrong",
        message: `Say how many, from 1 to ${mostAgentsAtOnce}: punktown agents limit 4, or punktown agents limit off.`,
      }
    : { kind: "agents", atOnce };
};

/** Reads `punktown spending`'s arguments: this month, or the one it names. */
const spendingCommand = (args: readonly string[]): Command => {
  if (args.length === 0) {
    return { kind: "spending" };
  }

  return args.length === 1 && isMonth(args[0])
    ? { kind: "spending", month: args[0] }
    : { kind: "wrong", message: "Say which month: punktown spending 2026-11" };
};

/**
 * Reads the terminal app's arguments. Anything that isn't an option is the
 * task, so `punktown fix the flaky test` works without quotes.
 */
export const readCommand = (args: readonly string[]): Command => {
  if (args[0] === "sign-out") {
    return args.length === 1 ? { kind: "signOut" } : { kind: "wrong", message: usage };
  }

  if (args[0] === "plugins") {
    return pluginsCommand(args.slice(1));
  }

  if (args[0] === "mcp") {
    return mcpCommand(args.slice(1));
  }

  if (args[0] === "agents") {
    return agentsCommand(args.slice(1));
  }

  if (args[0] === "keys") {
    const read = readKeysCommand(args.slice(1));

    return typeof read === "string" ? { kind: "wrong", message: read } : { kind: "keys", ...read };
  }

  if (args[0] === "spending") {
    return spendingCommand(args.slice(1));
  }

  if (args.includes("--help") || args.includes("-h")) {
    return { kind: "help" };
  }

  const read = readValues(args);

  if (typeof read === "string") {
    return { kind: "wrong", message: read };
  }

  const words = args.filter((word, index) => !switches.includes(word) && !read.taken.has(index));
  const unknown = words.find((word) => word.startsWith("--"));

  if (unknown !== undefined) {
    return { kind: "wrong", message: `There's no ${unknown} option.\n\n${usage}` };
  }

  const task = words.join(" ").trim();

  if (task.length > limits.title) {
    return { kind: "wrong", message: `Keep the task to ${limits.title} characters.` };
  }

  const crew = Number(read.values["--crew"] ?? 1);

  if (!Number.isInteger(crew) || crew < 1 || crew > largestCrew) {
    return { kind: "wrong", message: `A crew is 1 to ${largestCrew} critters.` };
  }

  return {
    kind: "run",
    agent: read.values["--agent"],
    crib: read.values["--crib"],
    task: task.length > 0 ? task : undefined,
    refresh: !args.includes("--no-refresh"),
    chats: !args.includes("--no-chats"),
    crew,
  };
};
