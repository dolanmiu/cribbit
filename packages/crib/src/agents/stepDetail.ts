import type { ToolCallUpdate } from "@agentclientprotocol/sdk";

/** How many paths a detail names before it stops counting them out. */
const namedPaths = 5;

/** `path` from the checkout's top, where it's inside it, as the person thinks of it. */
const fromTop = (path: string, cwd: string): string => {
  const top = cwd.replace(/[\\/]+$/, "");
  const rest = path.startsWith(top) ? path.slice(top.length) : "";

  // Either separator, since Windows paths may use both.
  return /^[\\/]./.test(rest) ? rest.slice(1) : path;
};

const listOf = (paths: readonly string[]): string => {
  const more = paths.length > namedPaths ? ` and ${paths.length - namedPaths} more` : "";

  return `${paths.slice(0, namedPaths).join(", ")}${more}`;
};

/**
 * The command a step runs, from its raw input. Agents put it under
 * `command`, as a line or as the program and its arguments.
 */
const commandOf = (rawInput: unknown): string | null => {
  if (typeof rawInput !== "object" || rawInput === null || !("command" in rawInput)) {
    return null;
  }

  const { command } = rawInput;

  if (typeof command === "string") {
    return command;
  }

  return Array.isArray(command) && command.every((part) => typeof part === "string")
    ? command.join(" ")
    : null;
};

/**
 * What a step an agent asks to take would actually run or change, read from
 * the step itself rather than the title the agent gave it: the command it
 * runs, the files it changes or makes, or the paths it touches. A title can
 * say "Run the tests" over any command at all, so the person sees both.
 * `null` when the step says none of these.
 */
export const stepDetail = (step: ToolCallUpdate, cwd: string): string | null => {
  const command = commandOf(step.rawInput);

  if (command !== null && command.trim().length > 0) {
    return `$ ${command.trim()}`;
  }

  const diffs = (step.content ?? []).flatMap((each) => (each.type === "diff" ? [each] : []));
  const made = diffs.filter(({ oldText }) => oldText === null || oldText === undefined);
  const changed = diffs.filter(({ oldText }) => oldText !== null && oldText !== undefined);
  const files = [
    made.length > 0 ? `Creates ${listOf(made.map(({ path }) => fromTop(path, cwd)))}` : null,
    changed.length > 0 ? `Changes ${listOf(changed.map(({ path }) => fromTop(path, cwd)))}` : null,
  ].filter((line) => line !== null);

  if (files.length > 0) {
    return files.join("\n");
  }

  const places = [...new Set((step.locations ?? []).map(({ path }) => fromTop(path, cwd)))];

  return places.length > 0 ? `In ${listOf(places)}` : null;
};
