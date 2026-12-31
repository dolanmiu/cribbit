// @vitest-environment node
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentTask } from "@punktown/crib/agents";

import { graceMs } from "./agentProcess";
import { runLaunchedAgent } from "./launchAgent";

const task: AgentTask = {
  prompt: "Fix the flaky test",
  cwd: process.cwd(),
  mcpServers: [],
  signal: new AbortController().signal,
  ask: async () => "no",
  report: () => {},
  act: () => {},
};

describe("runLaunchedAgent", () => {
  it("says when the agent can't be started", async () => {
    expect(await runLaunchedAgent(["punktown-no-such-agent"], task)).toMatchObject({
      ok: false,
      summary: expect.stringContaining("couldn't start"),
    });
  });

  it("starts the agent without the terminal's git repository, so git finds its own", async () => {
    const says = [
      "node",
      "-e",
      "console.error(process.env.GIT_DIR ?? 'no GIT_DIR'); process.exit(3)",
    ];
    process.env.GIT_DIR = "/somewhere/else/.git";

    try {
      expect(await runLaunchedAgent(says, task)).toMatchObject({
        summary: expect.stringContaining("no GIT_DIR"),
      });
    } finally {
      delete process.env.GIT_DIR;
    }
  });

  it("starts the agent with the key it's to use, or not at all", async () => {
    const key = { id: "work", name: "Work", agent: "claude", quota: null };
    const says = ["node", "-e", "console.error('key ' + process.env.SOME_KEY); process.exit(3)"];
    const run = (environmentFor?: Parameters<typeof runLaunchedAgent>[2]) =>
      runLaunchedAgent(says, { ...task, key }, environmentFor);

    expect(await run(async () => ({ ...process.env, SOME_KEY: "sk-1" }))).toMatchObject({
      summary: expect.stringContaining("key sk-1"),
    });
    expect(
      await run(async () => {
        throw new Error("“Work” was taken away.");
      }),
    ).toEqual({ ok: false, summary: "“Work” was taken away." });
    expect(await run()).toEqual({
      ok: false,
      summary: "This terminal can't give its agents API keys.",
    });
  });

  it("says why an agent that dies early did, from what it printed", async () => {
    const dies = ["node", "-e", "console.error('ANTHROPIC_API_KEY is not set'); process.exit(3)"];

    expect(await runLaunchedAgent(dies, task)).toEqual({
      ok: false,
      summary: "The agent stopped unexpectedly (exit 3): ANTHROPIC_API_KEY is not set",
    });
  });

  it("ends the task when the agent answers with an error but stays running", async () => {
    const answers = [
      "require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {",
      "  const { id, method } = JSON.parse(line);",
      "  const answer = method === 'initialize'",
      "    ? { result: { protocolVersion: 1 } }",
      "    : { error: { code: -32603, message: 'Internal error: You have hit your limit' } };",
      "  console.log(JSON.stringify({ jsonrpc: '2.0', id, ...answer }));",
      "});",
      "setInterval(() => {}, 1000);",
    ].join("\n");

    expect(await runLaunchedAgent([process.execPath, "-e", answers], task)).toMatchObject({
      ok: false,
      summary: "The agent hit an error: You have hit your limit",
    });
  });
});

/**
 * A stand-in agent that starts a program of its own in the background, as an
 * agent starting a dev server does, waits until it's running, then dies.
 * The program writes its process id to `pidFile` once it's ready, and with
 * `stubborn` it ignores being asked to finish.
 */
const agentStarting = (pidFile: string, stubborn: boolean): string[] => {
  const program = [
    stubborn ? "process.on('SIGTERM', () => {});" : "",
    "require('node:fs').writeFileSync(process.argv[1], String(process.pid));",
    "setInterval(() => {}, 1000);",
  ].join(" ");
  const agent = [
    "const { spawn } = require('node:child_process');",
    "const { existsSync } = require('node:fs');",
    `spawn(process.execPath, ['-e', ${JSON.stringify(program)}, process.argv[1]], { stdio: 'ignore' });`,
    "setInterval(() => existsSync(process.argv[1]) && process.exit(3), 20);",
  ].join(" ");

  return [process.execPath, "-e", agent, pidFile];
};

const isRunning = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/** Waits for `pid` to end, up to `withinMs`, saying whether it did. */
const ends = async (pid: number, withinMs: number): Promise<boolean> => {
  const until = Date.now() + withinMs;

  while (isRunning(pid) && Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  return !isRunning(pid);
};

// Windows has no process groups; `taskkill /T` stands in for them there.
describe.skipIf(process.platform === "win32")("stopping an agent", () => {
  let folder = "";
  let started: number | null = null;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "punktown-agent-"));
    started = null;
  });

  afterEach(async () => {
    if (started !== null && isRunning(started)) {
      process.kill(started, "SIGKILL");
    }

    await rm(folder, { recursive: true, force: true });
  });

  const run = async (stubborn: boolean): Promise<number> => {
    const pidFile = join(folder, "pid");

    await runLaunchedAgent(agentStarting(pidFile, stubborn), task);
    expect(existsSync(pidFile)).toBe(true);
    started = Number(readFileSync(pidFile, "utf8"));

    return started;
  };

  it("stops what the agent started too", async () => {
    expect(await ends(await run(false), 1000)).toBe(true);
  });

  it("ends what ignores being asked to finish, after a moment", async () => {
    const pid = await run(true);

    expect(isRunning(pid)).toBe(true);
    expect(await ends(pid, 6000)).toBe(true);
  }, 10_000);

  it("ends what the agent started even when the terminal is killed outright", async () => {
    const pidFile = join(folder, "pid");
    // A terminal that starts an agent, whose agent starts a program and goes.
    const starts = `import(${JSON.stringify(new URL("agentProcess.ts", import.meta.url).href)})
      .then(({ startAgent }) => startAgent(${JSON.stringify(agentStarting(pidFile, false))}, ${JSON.stringify(folder)}));
      setInterval(() => {}, 1000);`;
    const terminal = spawn(process.execPath, ["--import", "tsx", "-e", starts], {
      stdio: "ignore",
    });

    await vi.waitFor(() => expect(existsSync(pidFile)).toBe(true), { timeout: 5000 });
    started = Number(readFileSync(pidFile, "utf8"));
    // Killed outright, the terminal runs none of its own code to end it.
    terminal.kill("SIGKILL");

    expect(await ends(started, graceMs + 2000)).toBe(true);
  }, 10_000);
});
