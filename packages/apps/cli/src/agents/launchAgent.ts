import { ndJsonStream } from "@agentclientprotocol/sdk";
import { Readable, Writable } from "node:stream";

import { type AgentOutcome, type AgentTask, runAcpTask } from "@punktown/crib/agents";
import type { AgentKey } from "@punktown/crib/keys";

import { graceMs, startAgent, stopAgent } from "./agentProcess";

/** How much of what the agent printed to stderr is kept, to say why it failed. */
const keptErrors = 1500;

/**
 * Starts the agent `launch` names in the checkout, runs `task` with it over
 * ACP on its stdin and stdout, and stops it afterwards, along with anything
 * it started. Each task gets a fresh agent, so nothing one task did lingers
 * into the next.
 *
 * Its stderr is kept rather than shown, since it would draw over the
 * terminal's screen, and is reported if the agent dies before finishing. An
 * agent that ignores being told to stop is ended after a moment, so leaving
 * the terminal never hangs on it.
 *
 * A task with a key of the person's to use has the agent started with what
 * `environmentFor` makes of it, or not at all.
 */
export const runLaunchedAgent = async (
  launch: readonly string[],
  task: AgentTask,
  environmentFor?: (key: AgentKey) => Promise<NodeJS.ProcessEnv>,
): Promise<AgentOutcome> => {
  let environment: NodeJS.ProcessEnv | undefined;

  if (task.key != null) {
    try {
      // Without its key it would sign in by itself, and spend what the key's quota is there to save.
      environment = await environmentFor?.(task.key);
    } catch (error) {
      return { ok: false, summary: error instanceof Error ? error.message : String(error) };
    }

    if (environment === undefined) {
      return { ok: false, summary: "This terminal can't give its agents API keys." };
    }
  }

  const child = startAgent(launch, task.cwd, environment);
  let errors = "";

  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    errors = (errors + chunk).slice(-keptErrors);
  });

  const died = new Promise<AgentOutcome>((resolve) => {
    const report = (why: string): void =>
      resolve(
        task.signal.aborted
          ? { ok: false, summary: "Stopped before it finished." }
          : { ok: false, summary: `${why}${errors.trim() ? `: ${errors.trim()}` : "."}` },
      );

    child.once("error", (error) => report(`The agent couldn't start (${error.message})`));
    // `close` rather than `exit`, which can come before the last of its stderr is read.
    child.once("close", (code) => report(`The agent stopped unexpectedly (exit ${code})`));
  });
  const endAfterGrace = (): void => {
    setTimeout(() => stopAgent(child), graceMs).unref();
  };
  const stream = ndJsonStream(
    Writable.toWeb(child.stdin) as WritableStream<Uint8Array>,
    Readable.toWeb(child.stdout) as ReadableStream<Uint8Array>,
  );

  task.signal.addEventListener("abort", endAfterGrace, { once: true });

  try {
    // A connection that breaks is an agent that died, which `died` explains.
    return await Promise.race([runAcpTask(stream, task).catch(() => died), died]);
  } finally {
    task.signal.removeEventListener("abort", endAfterGrace);
    stopAgent(child);
  }
};
