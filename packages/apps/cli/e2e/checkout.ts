import { execFile } from "node:child_process";
import { mkdir, mkdtemp, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { vi } from "vitest";

const run = promisify(execFile);

export const git = async (cwd: string, args: readonly string[]): Promise<string> =>
  (
    await run("git", ["-c", "user.name=Sam", "-c", "user.email=sam@example.com", ...args], { cwd })
  ).stdout.trim();

/** Checks `check` until it passes, for what the terminal does in its own time. */
export const until = <T>(check: () => Promise<T>, timeout = 60_000): Promise<T> =>
  vi.waitFor(check, { timeout, interval: 250 });

/** Where a run keeps everything it makes, to be deleted whole once it's over. */
export type RunFolder = {
  readonly folder: string;
  /** A small repository for a critter to live in. */
  readonly checkout: string;
  /** Where the scripted agent marks what it does. */
  readonly trail: string;
  /** The terminal's settings, its session among them. */
  readonly configDir: string;
};

/** Makes a folder with a checkout in it, for one file's terminals to run in. */
export const makeRunFolder = async (): Promise<RunFolder> => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), "punktown-e2e-")));
  const checkout = join(folder, "meadow");
  const trail = join(folder, "trail");

  await mkdir(trail);
  await git(folder, ["init", "-q", "-b", "main", "meadow"]);
  await writeFile(join(checkout, "clock.txt"), "ticks\n");
  await git(checkout, ["add", "."]);
  await git(checkout, ["commit", "-qm", "First"]);

  return { folder, checkout, trail, configDir: join(folder, "config") };
};
