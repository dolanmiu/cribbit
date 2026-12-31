import { type ChildProcess, spawn } from "node:child_process";
import { readdir } from "node:fs/promises";

import { builtTerminal } from "./buildTerminal";

/** The built terminal, running in a checkout as someone would run it. */
export type RunningTerminal = {
  /** Everything it has printed so far, to show when a test fails. */
  readonly printed: () => string;
  /** Leaves as Ctrl+C does, and says how it exited. */
  readonly stop: () => Promise<number | null>;
  /** Kills it outright, as a crash or running out of memory would, leaving it no say. */
  readonly kill: () => Promise<void>;
};

const exitOf = (child: ChildProcess): Promise<number | null> =>
  child.exitCode !== null
    ? Promise.resolve(child.exitCode)
    : new Promise((resolve) => child.once("exit", (code) => resolve(code)));

/**
 * Starts the built terminal in `checkout` with `args`, its settings in
 * `configDir` and the scripted agent as its agent, leaving its trail in
 * `trail`.
 */
export const startTerminal = (
  args: readonly string[],
  { checkout, configDir, trail }: { checkout: string; configDir: string; trail: string },
): RunningTerminal => {
  const agent = new URL("scriptedAgent.ts", import.meta.url).pathname;
  const child = spawn(process.execPath, [builtTerminal, ...args], {
    cwd: checkout,
    env: {
      ...process.env,
      PUNKTOWN_CONFIG_DIR: configDir,
      PUNKTOWN_AGENT_COMMAND: `${process.execPath} ${agent}`,
      E2E_TRAIL: trail,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let printed = "";

  child.stdout?.on("data", (chunk: Buffer) => (printed += chunk.toString()));
  child.stderr?.on("data", (chunk: Buffer) => (printed += chunk.toString()));

  return {
    printed: () => printed,
    stop: async () => {
      child.kill("SIGINT");
      const left = setTimeout(() => child.kill("SIGKILL"), 30_000);
      const code = await exitOf(child);

      clearTimeout(left);
      return code;
    },
    kill: async () => {
      child.kill("SIGKILL");
      await exitOf(child);
    },
  };
};

/** The process ids on `trail` marked with `kind`, such as every agent started. */
export const marked = async (trail: string, kind: string): Promise<number[]> =>
  (await readdir(trail))
    .filter((name) => name.startsWith(`${kind}-`))
    .map((name) => Number(name.slice(kind.length + 1)));

/** Whether a process is still running. */
export const isRunning = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
