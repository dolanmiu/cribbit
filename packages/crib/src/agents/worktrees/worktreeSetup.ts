import type { Machine, Ran } from "./machine";
import { isAbsolutePath, within } from "./paths";

/** Where a checkout says how to set up its crewmates' worktrees, from its top. */
export const setupFile = ".punktown/worktrees.json";

/**
 * How a checkout's crewmates have their worktrees set up before each task,
 * since a new worktree has none of the checkout's installed dependencies or
 * the config git ignores, such as an `.env`.
 */
export type WorktreeSetup = {
  /** Paths from the checkout's top to copy into each new worktree, such as `.env`. */
  readonly copy: readonly string[];
  /** Commands to run in each new worktree, one after another, such as `npm ci`. */
  readonly setup: readonly string[];
  /**
   * What a crewmate's branch starts from: whatever the checkout has checked
   * out, or the default branch of its `origin` remote, fetched first.
   */
  readonly startFrom: "checkout" | "remote";
};

const noSetup: WorktreeSetup = { copy: [], setup: [], startFrom: "checkout" };

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((each) => typeof each === "string" && each.length > 0);

/** Whether `path` stays inside the checkout, so a copy can't reach anywhere else. */
const staysInside = (path: string): boolean =>
  !isAbsolutePath(path) && !path.split(/[\\/]/).includes("..");

/** What's wrong with a setup file's contents, or `null` when it can be used. */
const problemWith = (value: unknown): string | null => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return "should hold an object";
  }

  const { copy, setup, startFrom } = value as Record<string, unknown>;

  if (copy !== undefined && !(isStrings(copy) && copy.every(staysInside))) {
    return '"copy" should list paths inside the checkout';
  }

  if (setup !== undefined && !isStrings(setup)) {
    return '"setup" should list commands';
  }

  if (startFrom !== undefined && startFrom !== "checkout" && startFrom !== "remote") {
    return '"startFrom" should be "checkout" or "remote"';
  }

  return null;
};

/**
 * The checkout's setup, read afresh for each task so a change applies to the
 * next one, or none when it has no setup file. A file it can't use fails the
 * task, saying what's wrong, rather than running the crew without it.
 */
export const readWorktreeSetup = async (
  checkout: string,
  { readText }: Pick<Machine, "readText">,
): Promise<WorktreeSetup> => {
  const text = await readText(within(checkout, setupFile));

  if (text === null) {
    return noSetup;
  }

  let value: unknown;

  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(`${setupFile} isn't valid JSON.`);
  }

  const problem = problemWith(value);

  if (problem !== null) {
    throw new Error(`${setupFile} ${problem}.`);
  }

  return { ...noSetup, ...(value as Partial<WorktreeSetup>) };
};

/**
 * Copies each of `paths` the checkout has into a new worktree, leaving any
 * the worktree already has, such as a tracked file, as git checked it out.
 */
const copyInto = async (
  checkout: string,
  cwd: string,
  paths: readonly string[],
  { exists, copy }: Pick<Machine, "exists" | "copy">,
) => {
  for (const path of paths) {
    if (await exists(within(checkout, path))) {
      await copy(within(checkout, path), within(cwd, path));
    }
  }
};

/** How long one setup command may take, since an install can be slow. */
const setupMs = 20 * 60_000;

/** How much of what a setup command printed is kept, to say why it failed. */
const keptOutput = 1500;

/** Why a setup command failed, or `null` when it succeeded. */
const failureOf = (ran: Ran): { why: string; printed: string } | null => {
  switch (ran.ended) {
    case "exited":
      return ran.code === 0 ? null : { why: `exited ${ran.code}`, printed: ran.output };
    case "timedOut":
      return { why: `took longer than ${setupMs / 60_000} minutes`, printed: ran.output };
    case "couldNotStart":
      return { why: `couldn't start (${ran.why})`, printed: "" };
  }
};

/**
 * Runs one setup command in the worktree, through the shell, as the leader
 * of a process group, so it and anything it left running are ended after.
 */
const runCommand = async (command: string, cwd: string, { run }: Pick<Machine, "run">) => {
  const failure = failureOf(await run(command, cwd, { limitMs: setupMs, keep: keptOutput }));

  if (failure !== null) {
    const printed = failure.printed.trim();

    throw new Error(
      `Setting up the worktree failed: \`${command}\` ${failure.why}${printed ? `:\n${printed}` : "."}`,
    );
  }
};

/**
 * Sets a new worktree up as the checkout's setup says: copies in the files,
 * then runs each command in turn, failing with what the first to fail
 * printed.
 */
export const setUpWorktree = async (
  checkout: string,
  cwd: string,
  setup: WorktreeSetup,
  machine: Machine,
): Promise<void> => {
  await copyInto(checkout, cwd, setup.copy, machine);

  for (const command of setup.setup) {
    await runCommand(command, cwd, machine);
  }
};

/**
 * The paths a setup copied in that are still as they were copied, which
 * removing the worktree loses nothing of: a copied folder, or a file the
 * agent left as the checkout has it. One it changed is work to keep.
 */
export const copiedAsIs = async (
  checkout: string,
  cwd: string,
  setup: WorktreeSetup,
  { exists, unchanged }: Pick<Machine, "exists" | "unchanged">,
): Promise<string[]> => {
  const asIs = await Promise.all(
    setup.copy.map(async (path) => {
      const [here, there] = [within(cwd, path), within(checkout, path)];

      return (await exists(here)) && (await exists(there)) && unchanged(here, there);
    }),
  );

  return setup.copy.filter((_, index) => asIs[index]);
};
