import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runAgentsCommand } from "./agentsCommand";
import { agentsFile, turnsFolder } from "./agentTurns";

let configDir: string;

beforeEach(async () => {
  configDir = await mkdtemp(join(tmpdir(), "punktown-agents-"));
});

afterEach(async () => {
  await rm(configDir, { recursive: true, force: true });
});

const run = async (atOnce?: number | null) => {
  const print = vi.fn();
  const code = await runAgentsCommand(
    { atOnce },
    {
      file: agentsFile(configDir),
      folder: turnsFolder(configDir),
      isAlive: (pid) => pid === 100,
      print,
    },
  );

  return { code, said: print.mock.calls.map(([line]) => line as string) };
};

describe("punktown agents", () => {
  it("says how many agents may work at once, and how many are", async () => {
    await mkdir(turnsFolder(configDir), { recursive: true });
    await writeFile(join(turnsFolder(configDir), "100-a.turn"), "");
    await writeFile(join(turnsFolder(configDir), "300-b.turn"), "");

    expect(await run()).toEqual({
      code: 0,
      said: ["Any number of agents work at once on this computer. 1 is at work now."],
    });
  });

  it("sets how many may, and lifts the limit again", async () => {
    expect((await run(1)).said).toEqual([
      "At most 1 agent works at once on this computer. 0 are at work now.",
    ]);
    expect((await run()).said[0]).toContain("At most 1 agent works");
    expect((await run(4)).said[0]).toContain("At most 4 agents work");
    expect((await run(null)).said[0]).toContain("Any number of agents");
  });
});
