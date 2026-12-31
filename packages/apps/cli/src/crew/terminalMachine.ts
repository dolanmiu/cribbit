import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, readFile, rm, stat } from "node:fs/promises";
import { promisify } from "node:util";

import type { Gh, Git, Machine, Ran } from "@punktown/crib/agents";

import { startAgent, stopAgent } from "../agents/agentProcess";
import { withoutRepository } from "../home/gitEnvironment";

const runFile = promisify(execFile);

/** Runs git as the terminal does, without the variables that point it at one repository. */
export const git: Git = async (cwd, args, env = {}) =>
  (
    await runFile("git", [...args], { cwd, env: { ...withoutRepository(process.env), ...env } })
  ).stdout.trimEnd();

/** Runs `gh` as the terminal does, without the variables that point git at one repository. */
export const gh: Gh = async (cwd, args) =>
  (await runFile("gh", [...args], { cwd, env: withoutRepository(process.env) })).stdout.trim();

const readText = async (path: string): Promise<string | null> => {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }

    throw error;
  }
};

const unchanged = async (copy: string, original: string): Promise<boolean> =>
  (await stat(copy)).isDirectory() || (await readFile(copy)).equals(await readFile(original));

const run: Machine["run"] = (command, cwd, { limitMs, keep }) =>
  new Promise<Ran>((resolve) => {
    const child = startAgent(
      process.platform === "win32" ? [command] : ["/bin/sh", "-c", command],
      cwd,
    );
    let output = "";
    const kept = (chunk: string): void => {
      output = (output + chunk).slice(-keep);
    };
    const timer = setTimeout(() => {
      stopAgent(child);
      resolve({ ended: "timedOut", output });
    }, limitMs);

    child.stdout.setEncoding("utf8").on("data", kept);
    child.stderr.setEncoding("utf8").on("data", kept);
    child.stdin.end();
    child.once("error", (error) => {
      clearTimeout(timer);
      resolve({ ended: "couldNotStart", why: error.message });
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      stopAgent(child);
      resolve({ ended: "exited", code, output });
    });
  });

/**
 * The terminal's own computer, as keeping worktrees and checkpoints reaches it: git, `gh`,
 * files and commands, each with Node.
 */
export const terminalMachine: Machine = {
  git,
  gh,
  exists: async (path) => existsSync(path),
  readText,
  copy: (from, to) =>
    cp(from, to, { recursive: true, force: false, errorOnExist: false, preserveTimestamps: true }),
  unchanged,
  remove: (path) => rm(path, { force: true }),
  run,
};
