import { ndJsonStream } from "@agentclientprotocol/sdk";
import { spawn } from "node:child_process";
import { Readable, Writable } from "node:stream";

import { runAcpTask } from "./acpTask";
import type { AgentOutcome, AgentTask } from "./agentTask";

/** How much of what the agent printed to stderr is kept, to say why it failed. */
const keptErrors = 1500;

/** How long an agent told to stop gets to wind down before it is ended. */
const graceMs = 3000;

/**
 * Starts the agent `launch` names in the checkout, runs `task` with it over
 * ACP on its stdin and stdout, and stops it afterwards. Each task gets a fresh
 * agent, so nothing one task did lingers into the next.
 *
 * Its stderr is kept rather than shown, since it would draw over the
 * terminal's screen, and is reported if the agent dies before finishing. An
 * agent that ignores being told to stop is ended after a moment, so leaving
 * the terminal never hangs on it.
 */
export const runLaunchedAgent = async (
  launch: readonly string[],
  task: AgentTask,
): Promise<AgentOutcome> => {
  const [command, ...args] = launch;
  // Windows starts `npx` and the like through `cmd`, as `npx.cmd`.
  const child = spawn(command, args, {
    cwd: task.cwd,
    stdio: ["pipe", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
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
    setTimeout(() => child.kill(), graceMs).unref();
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
    child.kill();
  }
};
