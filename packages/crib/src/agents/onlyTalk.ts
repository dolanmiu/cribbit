import type { AgentTask } from "./agentTask";

/**
 * A turn of an agent that's only talk, such as answering a neighbour or
 * deciding what to do next: it has no tools, nothing of its person's in reach
 * in `cwd`, which is an empty folder, and is refused whatever it asks to do.
 */
export const onlyTalk = (
  talk: Pick<AgentTask, "prompt" | "cwd" | "signal" | "role" | "thinksLittle">,
): AgentTask => ({
  ...talk,
  mcpServers: [],
  ask: () => Promise.resolve("no"),
  report: () => {},
  act: () => {},
  villageToolsOnly: true,
});
