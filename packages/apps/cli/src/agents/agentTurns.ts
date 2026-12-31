import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import type { AgentTurns } from "@punktown/crib/agents";

/** The most agents someone may let this computer run at once, which is plenty. */
export const mostAgentsAtOnce = 50;

/**
 * How many agents may work at once on this computer, `null` for any number.
 * Kept beside the terminal's other files, which the desktop app shares, so
 * every runner on the computer keeps to the same number.
 */
export type AgentsSettings = { readonly atOnce: number | null };

export const agentsFile = (configDir: string): string => join(configDir, "agents.json");

/** Where each runner on this computer keeps a file for each turn it holds. */
export const turnsFolder = (configDir: string): string => join(configDir, "agent-turns");

const isAtOnce = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= mostAgentsAtOnce;

/** This computer's agents settings; any number at once if none are saved, or they don't read. */
export const readAgentsSettings = async (file: string): Promise<AgentsSettings> => {
  try {
    const { atOnce } = JSON.parse(await readFile(file, "utf8")) as { atOnce?: unknown };

    return { atOnce: isAtOnce(atOnce) ? atOnce : null };
  } catch {
    return { atOnce: null };
  }
};

export const saveAgentsSettings = async (file: string, settings: AgentsSettings): Promise<void> => {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(settings, null, 2)}\n`);
};

/** Whether a process is still running: one we may not signal still is. */
export const isRunning = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
};

/** A turn's file names the process holding it, so a turn left by one that died can be freed. */
const holderOf = (name: string): number => Number(name.split("-")[0]);

/**
 * The turns held now by running processes, freeing any left by one that
 * ended without giving them back, such as a terminal that crashed.
 */
export const turnsHeld = async (
  folder: string,
  isAlive: (pid: number) => boolean = isRunning,
): Promise<string[]> => {
  const names = (await readdir(folder).catch(() => [])).filter((name) => name.endsWith(".turn"));
  const gone = names.filter((name) => !isAlive(holderOf(name)));

  await Promise.all(gone.map((name) => rm(join(folder, name), { force: true })));
  return names.filter((name) => !gone.includes(name));
};

/** How long a lock may stand before it's taken as left by a process that died holding it. */
const staleLockMs = 10_000;

/** How often a runner tries the lock again while another holds it, for the moment it takes. */
const lockRetryMs = 25;

/**
 * Runs `work` while no other runner on this computer is counting turns, so
 * two can't both take the last one. A directory is made atomically or not at
 * all, so it serves as the lock.
 */
const counting = async <Result>(
  folder: string,
  now: () => number,
  work: () => Promise<Result>,
): Promise<Result> => {
  const lock = join(folder, "counting");

  for (;;) {
    try {
      await mkdir(lock);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
        throw error;
      }

      const since = await stat(lock).then(
        ({ mtimeMs }) => mtimeMs,
        () => null,
      );

      if (since !== null && now() - since > staleLockMs) {
        await rm(lock, { recursive: true, force: true });
      } else {
        await sleep(lockRetryMs);
      }
    }
  }

  try {
    return await work();
  } finally {
    await rm(lock, { recursive: true, force: true });
  }
};

export type TurnsOptions = {
  /** This computer's agents settings, read afresh for each turn, so a change counts at once. */
  readonly settings: () => Promise<AgentsSettings>;
  readonly folder: string;
  readonly pid?: number;
  readonly isAlive?: (pid: number) => boolean;
  /** How often a runner waiting for a turn looks again. */
  readonly retryMs?: number;
  readonly now?: () => number;
};

/**
 * This computer's turns to run an agent, shared by every runner on it
 * through a file per turn in `folder`, named for the process holding it.
 * A turn is taken while no other runner is counting, if fewer than the
 * settings allow are held, and a runner waiting for one looks again every
 * `retryMs`. Each turn is counted even with no limit set, so a limit set
 * while agents work counts those already at it.
 */
export const turnsOnThisComputer = ({
  settings,
  folder,
  pid = process.pid,
  isAlive = isRunning,
  retryMs = 1000,
  now = Date.now,
}: TurnsOptions): AgentTurns => ({
  take: async (signal, waiting) => {
    await mkdir(folder, { recursive: true });

    let told = false;

    for (;;) {
      signal.throwIfAborted();

      const { atOnce } = await settings();
      const taken = await counting(folder, now, async () => {
        const held = await turnsHeld(folder, isAlive);

        if (atOnce !== null && held.length >= atOnce) {
          return null;
        }

        const name = join(folder, `${pid}-${randomUUID()}.turn`);

        await writeFile(name, "");
        return name;
      });

      if (taken !== null) {
        // Given back as the task ends, which may be as the process exits, so at once.
        return () => rmSync(taken, { force: true });
      }

      if (!told) {
        told = true;
        waiting(atOnce ?? 0);
      }

      await sleep(retryMs, undefined, { signal });
    }
  },
});
