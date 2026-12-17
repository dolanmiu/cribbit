import { afterEach, describe, expect, it, vi } from "vitest";

import type { AgentEvent } from "./agentProcess";

/** The desktop app's side, in the test: each command answers as a test says. */
const tauri = vi.hoisted(() => {
  class Channel<T> {
    onmessage: (event: T) => void;

    constructor(onmessage: (event: T) => void) {
      this.onmessage = onmessage;
    }
  }

  return { Channel, invoke: vi.fn() };
});

vi.mock("@tauri-apps/api/core", () => tauri);

const { desktopMachine } = await import("./desktopMachine");

/** Starts each command as an agent, which says `lines` and then exits with `code`, if any. */
const startsSaying = (lines: readonly string[], code?: number | null) => {
  tauri.invoke.mockImplementation(async (command: string, args: Record<string, unknown>) => {
    if (command !== "start_agent") {
      return undefined;
    }

    const channel = args.onEvent as { onmessage: (event: AgentEvent) => void };

    queueMicrotask(() => {
      lines.forEach((line) => channel.onmessage({ kind: "line", line }));

      if (code !== undefined) {
        channel.onmessage({ kind: "exit", code, errors: "" });
      }
    });
    return 7;
  });
};

afterEach(() => {
  tauri.invoke.mockReset();
  vi.useRealTimers();
});

describe("desktopMachine", () => {
  it("tells a gh that isn't installed from what gh said went wrong", async () => {
    tauri.invoke.mockRejectedValueOnce({ missing: true, said: "Couldn't run gh: not found" });
    await expect(desktopMachine.gh("/burrow", ["pr", "view"])).rejects.toMatchObject({
      code: "ENOENT",
    });

    tauri.invoke.mockRejectedValueOnce({ missing: false, said: "no pull requests found" });
    await expect(desktopMachine.gh("/burrow", ["pr", "view"])).rejects.toMatchObject({
      message: "no pull requests found",
      stderr: "no pull requests found",
    });
  });

  it("runs a setup command through the shell, keeping the end of what it printed", async () => {
    startsSaying(["added 312 packages", "npm warn deprecated glob", "done"], 0);

    const ran = await desktopMachine.run("npm ci", "/worktrees/t1", { limitMs: 60_000, keep: 10 });

    expect(ran).toEqual({ ended: "exited", code: 0, output: "glob\ndone\n" });
    expect(tauri.invoke).toHaveBeenCalledWith("start_agent", {
      launch: ["/bin/sh", "-c", "exec 2>&1 </dev/null\nnpm ci"],
      cwd: "/worktrees/t1",
      onEvent: expect.any(tauri.Channel),
    });
    // Whatever it left running is ended with it.
    expect(tauri.invoke).toHaveBeenLastCalledWith("stop_agent", { agent: 7 });
  });

  it("stops a setup command that runs out of time", async () => {
    vi.useFakeTimers();
    startsSaying(["installing…"]);

    const running = desktopMachine.run("npm ci", "/worktrees/t1", { limitMs: 1000, keep: 100 });

    await vi.advanceTimersByTimeAsync(1000);

    expect(await running).toEqual({ ended: "timedOut", output: "installing…\n" });
    expect(tauri.invoke).toHaveBeenLastCalledWith("stop_agent", { agent: 7 });
  });

  it("says why a setup command couldn't start", async () => {
    tauri.invoke.mockRejectedValueOnce("No such folder");

    expect(await desktopMachine.run("npm ci", "/gone", { limitMs: 1000, keep: 100 })).toEqual({
      ended: "couldNotStart",
      why: "No such folder",
    });
  });
});
