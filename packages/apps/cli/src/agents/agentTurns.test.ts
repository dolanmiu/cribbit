import { mkdir, mkdtemp, readdir, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  agentsFile,
  type AgentsSettings,
  readAgentsSettings,
  saveAgentsSettings,
  turnsOnThisComputer,
} from "./agentTurns";

let configDir: string;
let folder: string;

beforeEach(async () => {
  configDir = await mkdtemp(join(tmpdir(), "punktown-turns-"));
  folder = join(configDir, "agent-turns");
});

afterEach(async () => {
  await rm(configDir, { recursive: true, force: true });
});

/** Two processes' runners on one computer, as their pids say, where `alive` are running. */
const runners = (atOnce: number | null, alive = new Set([100, 200])) => {
  const settings = async (): Promise<AgentsSettings> => ({ atOnce });
  const isAlive = (pid: number) => alive.has(pid);
  const at = (pid: number) => turnsOnThisComputer({ settings, folder, pid, isAlive, retryMs: 10 });

  return { first: at(100), second: at(200), alive };
};

const never = new AbortController().signal;

describe("turns to run an agent on this computer", () => {
  it("lets as many agents work at once as the settings allow, across processes", async () => {
    const { first, second } = runners(2);
    const waiting = vi.fn();

    const one = await first.take(never, waiting);
    await second.take(never, waiting);
    const third = second.take(never, waiting);

    await vi.waitFor(() => expect(waiting).toHaveBeenCalledOnce());
    expect(waiting).toHaveBeenCalledWith(2);

    one();
    one();
    await expect(third).resolves.toBeTypeOf("function");
    expect(await readdir(folder)).toHaveLength(2);
  });

  it("counts every agent with no limit set, so one set later counts them", async () => {
    const { first } = runners(null);

    await Promise.all([1, 2, 3].map(() => first.take(never, vi.fn())));

    expect((await readdir(folder)).filter((name) => name.endsWith(".turn"))).toHaveLength(3);
  });

  it("frees a turn left by a process that ended without giving it back", async () => {
    const { first, second, alive } = runners(1);

    await first.take(never, vi.fn());
    alive.delete(100);

    await expect(second.take(never, vi.fn())).resolves.toBeTypeOf("function");
    expect(await readdir(folder)).toEqual([expect.stringMatching(/^200-.+\.turn$/)]);
  });

  it("stops waiting when asked to", async () => {
    const { first, second } = runners(1);
    const stop = new AbortController();

    await first.take(never, vi.fn());
    const waiting = second.take(stop.signal, vi.fn());
    stop.abort();

    await expect(waiting).rejects.toThrow();
  });

  it("takes over a lock left by a process that died while counting", async () => {
    const { first } = runners(1);
    const lock = join(folder, "counting");
    const minuteAgo = new Date(Date.now() - 60_000);

    await mkdir(lock, { recursive: true });
    await utimes(lock, minuteAgo, minuteAgo);

    await expect(first.take(never, vi.fn())).resolves.toBeTypeOf("function");
  });
});

describe("this computer's agents settings", () => {
  it("saves how many agents work at once, and reads any number when it can't tell", async () => {
    const file = agentsFile(configDir);

    expect(await readAgentsSettings(file)).toEqual({ atOnce: null });

    await saveAgentsSettings(file, { atOnce: 3 });
    expect(await readAgentsSettings(file)).toEqual({ atOnce: 3 });

    await writeFile(file, '{ "atOnce": 0 }');
    expect(await readAgentsSettings(file)).toEqual({ atOnce: null });

    await writeFile(file, "not json");
    expect(await readAgentsSettings(file)).toEqual({ atOnce: null });
  });
});
