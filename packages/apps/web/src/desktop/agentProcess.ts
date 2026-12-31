import type { AnyMessage, Stream } from "@agentclientprotocol/sdk";
import { Channel, invoke } from "@tauri-apps/api/core";

import { type AgentOutcome, type AgentTask, runAcpTask } from "@punktown/crib/agents";
import { keyUseOf } from "@punktown/crib/keys";

/** What the desktop app says of an agent it started, as `AgentEvent` in Rust. */
export type AgentEvent =
  /** A line the agent wrote, which in ACP is one message. */
  | { readonly kind: "line"; readonly line: string }
  /** The agent has gone, and the end of what it said on stderr. */
  | { readonly kind: "exit"; readonly code: number | null; readonly errors: string };

/** How long an agent told to stop gets to wind down before it is ended. */
const graceMs = 3000;

/** A line as an ACP message, or `null` for anything else an agent prints. */
const messageIn = (line: string): AnyMessage | null => {
  try {
    const message: unknown = JSON.parse(line);

    return typeof message === "object" && message !== null && !Array.isArray(message)
      ? (message as AnyMessage)
      : null;
  } catch {
    return null;
  }
};

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Runs `task` with the agent `launch` names, started in the task's checkout
 * by the desktop app, and stops it afterwards. A web view can't start a
 * program, so the desktop app starts it and passes its messages back and
 * forth; the task itself runs here, over ACP, exactly as in the terminal.
 * Each task gets a fresh agent, so nothing one task did lingers into the next.
 *
 * An agent that dies before finishing is reported with the end of what it
 * printed, and one that ignores being told to stop is ended after a moment.
 */
export const runAgentProcess = async (
  launch: readonly string[],
  task: AgentTask,
): Promise<AgentOutcome> => {
  let deliver: ReadableStreamDefaultController<AnyMessage> | null = null;
  let exited: (event: Extract<AgentEvent, { kind: "exit" }>) => void = () => {};
  const exit = new Promise<Extract<AgentEvent, { kind: "exit" }>>((resolve) => (exited = resolve));
  const readable = new ReadableStream<AnyMessage>({
    start: (controller) => {
      deliver = controller;
    },
  });
  const events = new Channel<AgentEvent>((event) => {
    if (event.kind === "exit") {
      deliver?.close();
      exited(event);
      return;
    }

    const message = messageIn(event.line);

    if (message !== null) {
      deliver?.enqueue(message);
    }
  });
  let agent: number;

  try {
    agent = await invoke<number>("start_agent", {
      launch,
      cwd: task.cwd,
      // Only which key: the Rust side reads the key itself, as it starts the agent.
      key: task.key == null ? null : keyUseOf(task.key),
      onEvent: events,
    });
  } catch (error) {
    return { ok: false, summary: messageOf(error) };
  }

  const stream: Stream = {
    readable,
    writable: new WritableStream<AnyMessage>({
      write: (message) => invoke("send_to_agent", { agent, line: JSON.stringify(message) }),
    }),
  };
  const died = exit.then(({ code, errors }): AgentOutcome => {
    const why = `The agent stopped unexpectedly (exit ${code ?? "on a signal"})`;

    return task.signal.aborted
      ? { ok: false, summary: "Stopped before it finished." }
      : { ok: false, summary: `${why}${errors.trim() ? `: ${errors.trim()}` : "."}` };
  });
  const stop = (): void => {
    invoke("stop_agent", { agent }).catch(() => {});
  };
  const stopAfterGrace = (): void => {
    window.setTimeout(stop, graceMs);
  };

  task.signal.addEventListener("abort", stopAfterGrace, { once: true });

  try {
    // A connection that breaks is an agent that died, which `died` explains.
    return await Promise.race([runAcpTask(stream, task).catch(() => died), died]);
  } finally {
    task.signal.removeEventListener("abort", stopAfterGrace);
    stop();
  }
};
