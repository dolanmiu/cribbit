import { type ChildProcessWithoutNullStreams, spawn, spawnSync } from "node:child_process";

import { withoutRepository } from "../home/gitEnvironment";
import { startKeeper, type TellKeeper } from "./agentKeeper";

/** How long an agent told to stop gets to wind down before it is ended. */
export const graceMs = 3000;

const onWindows = process.platform === "win32";

/** The agents this terminal started whose processes may still be running. */
const running = new Set<number>();

/** Tells the keeper of each agent's group, once there is an agent to keep. */
let keeper: TellKeeper | null = null;

const forget = (pid: number): boolean => {
  keeper?.(`-${pid}`);
  return running.delete(pid);
};

/**
 * Signals the agent `pid` and everything it started. Elsewhere it leads a
 * process group of its own, so a negative id reaches the whole group, even
 * once the agent itself has gone. Windows has no groups, so `taskkill /T`
 * walks the agent's children instead.
 */
const signal = (pid: number, how: "finish" | "end"): void => {
  if (onWindows) {
    const args = ["/PID", String(pid), "/T", ...(how === "end" ? ["/F"] : [])];

    spawn("taskkill", args, { stdio: "ignore", windowsHide: true }).on("error", () => {});
    return;
  }

  try {
    process.kill(-pid, how === "finish" ? "SIGTERM" : "SIGKILL");
  } catch {
    // The group has already gone.
  }
};

/** Ends every agent still running, at once, as the terminal itself goes. */
const endEveryAgent = (): void => {
  for (const pid of running) {
    if (onWindows) {
      spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    } else {
      signal(pid, "end");
    }
  }

  running.clear();
};

let watchingExit = false;

/**
 * Ends the agents along with the terminal. An agent leads a group of its own,
 * so the terminal's own Ctrl+C, or its window closing, no longer reaches it.
 * A signal the terminal doesn't handle is raised again once they're ended, so
 * it goes as it would have.
 */
const watchExit = (): void => {
  if (watchingExit) {
    return;
  }

  watchingExit = true;
  process.on("exit", endEveryAgent);

  for (const name of ["SIGHUP", "SIGTERM"] as const) {
    process.once(name, () => {
      endEveryAgent();
      process.kill(process.pid, name);
    });
  }
};

/**
 * Starts the agent `launch` names in `cwd`, as the leader of a process group
 * of its own, so stopping it stops whatever it started too: a dev server, a
 * test watcher or a build it ran in the background would otherwise live on,
 * still writing to the checkout. Windows starts `npx` and the like through
 * `cmd`, as `npx.cmd`.
 */
export const startAgent = (
  launch: readonly string[],
  cwd: string,
  environment: NodeJS.ProcessEnv = process.env,
): ChildProcessWithoutNullStreams => {
  const [command, ...args] = launch;
  const child = spawn(command, args, {
    cwd,
    // Git finds the repository from the folder the agent works in, never from the terminal's.
    env: withoutRepository(environment),
    stdio: ["pipe", "pipe", "pipe"],
    shell: onWindows,
    detached: !onWindows,
    windowsHide: true,
  });

  if (child.pid !== undefined) {
    watchExit();
    keeper ??= startKeeper(graceMs);
    keeper(`+${child.pid}`);
    running.add(child.pid);
  }

  return child;
};

/**
 * Stops an agent and everything it started: asks them to finish, then ends
 * whatever is left after `graceMs`, since some ignore being asked.
 */
export const stopAgent = (child: ChildProcessWithoutNullStreams): void => {
  const { pid } = child;

  if (pid === undefined || !running.has(pid)) {
    return;
  }

  signal(pid, "finish");
  setTimeout(() => {
    if (forget(pid)) {
      signal(pid, "end");
    }
  }, graceMs).unref();
};
