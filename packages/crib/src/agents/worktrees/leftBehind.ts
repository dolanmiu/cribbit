import { changedIn, type Commits, describeCommits, type Git } from "../gitFacts";
import type { Machine } from "./machine";
import { isAbsolutePath, within } from "./paths";

/**
 * Folders and files that tools make again from the source, so a worktree
 * holding only these, among what git ignores, loses nothing when it goes.
 */
const remadeNames = new Set([
  "node_modules",
  "dist",
  "build",
  "out",
  "target",
  "coverage",
  ".turbo",
  ".next",
  ".nuxt",
  ".svelte-kit",
  ".cache",
  ".parcel-cache",
  ".vite",
  "__pycache__",
  ".pytest_cache",
  ".mypy_cache",
  ".ruff_cache",
  ".venv",
  "venv",
  ".gradle",
  ".dart_tool",
  ".DS_Store",
]);

const remadeEndings = [".tsbuildinfo", ".pyc"];

const isRemade = (path: string): boolean =>
  path.split("/").some((part) => remadeNames.has(part)) ||
  remadeEndings.some((ending) => path.endsWith(ending));

/** What git leaves mid-way through each operation, and what to call it. */
const underWayMarks = [
  ["MERGE_HEAD", "merge"],
  ["rebase-merge", "rebase"],
  ["rebase-apply", "rebase"],
  ["CHERRY_PICK_HEAD", "cherry-pick"],
  ["REVERT_HEAD", "revert"],
  ["BISECT_LOG", "bisect"],
] as const;

/** What a worktree holds that removing it would lose, as git itself sees it. */
export type LeftBehind = {
  /** The branch the worktree has checked out, or `null` on a detached HEAD. */
  readonly current: string | null;
  /** The files changed, or new and not ignored, and not committed. */
  readonly changed: readonly string[];
  /** Files git ignores that tools wouldn't make again, such as an `.env`. */
  readonly ignored: readonly string[];
  /** A merge, rebase or other operation git was left part-way through. */
  readonly underWay: string | null;
  /** How many commits the worktree's HEAD has that no branch holds. */
  readonly loose: number;
};

const pathsOf = (output: string): string[] => output.split("\0").filter((path) => path.length > 0);

/**
 * Looks at everything `git worktree remove` would throw away. Its own check
 * isn't enough: it follows `status.showUntrackedFiles`, so new files can go
 * unseen, it deletes ignored files, and it drops commits on a detached HEAD.
 */
export const leftBehindIn = async (
  cwd: string,
  { git: runGit, exists }: Pick<Machine, "git" | "exists">,
  /** Paths, from the worktree's top, that were put there to be thrown away, such as a copied `.env`. */
  disposable: readonly string[] = [],
): Promise<LeftBehind> => {
  const isDisposable = (path: string): boolean =>
    isRemade(path) ||
    disposable.some((each) => {
      const put = each.replace(/^\.\//, "").replace(/\/$/, "");

      return path === put || path.startsWith(`${put}/`);
    });

  const current = await runGit(cwd, ["branch", "--show-current"]);
  // Every untracked file, whatever the person's config hides from `git status`.
  const changed = [...(await changedIn(cwd, runGit)).keys()];
  const ignored = pathsOf(
    await runGit(cwd, [
      "ls-files",
      "-z",
      "--others",
      "--ignored",
      "--exclude-standard",
      "--directory",
    ]),
  );
  const marks = (
    await runGit(cwd, ["rev-parse", ...underWayMarks.flatMap(([mark]) => ["--git-path", mark])])
  ).split("\n");
  const markedAt = (index: number): string => {
    const mark = marks[index] ?? "";

    return isAbsolutePath(mark) ? mark : within(cwd, mark);
  };
  const underWayAt = await Promise.all(underWayMarks.map((_, index) => exists(markedAt(index))));
  const underWay = underWayMarks.find((_, index) => underWayAt[index]);
  const loose = Number(await runGit(cwd, ["rev-list", "--count", "HEAD", "--not", "--branches"]));

  return {
    current: current.length > 0 ? current : null,
    changed,
    ignored: ignored.filter((path) => !isDisposable(path.replace(/\/$/, ""))),
    underWay: underWay?.[1] ?? null,
    loose,
  };
};

/**
 * Whether the agent stashed work on any of `branches`. The stash is shared by
 * every worktree of the checkout, so it outlives the worktree, but turns up
 * in the person's own stash list, where they wouldn't think to look.
 */
export const stashedOn = async (
  cwd: string,
  runGit: Git,
  branches: readonly string[],
): Promise<boolean> => {
  const stashes = (await runGit(cwd, ["stash", "list", "--format=%gs"])).split("\n");

  return stashes.some((stash) =>
    branches.some((name) => stash.startsWith(`WIP on ${name}:`) || stash.startsWith(`On ${name}:`)),
  );
};

const listOf = (items: readonly string[]): string => {
  return items.length <= 1
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
};

/** How many ignored files a report names before it stops counting them out. */
const namedIgnored = 3;

/**
 * Why a worktree has to stay, each as a few words for the report, or none
 * when removing it loses nothing.
 */
export const reasonsToKeep = (left: LeftBehind): string[] => {
  const named = (files: readonly string[]): string =>
    `${files.slice(0, namedIgnored).join(", ")}${files.length > namedIgnored ? ", …" : ""}`;

  return [
    left.changed.length > 0 ? `changes it didn't commit (${named(left.changed)})` : null,
    left.ignored.length > 0 ? `files git ignores (${named(left.ignored)})` : null,
    left.underWay === null ? null : `a ${left.underWay} under way`,
    left.loose > 0
      ? `${left.loose} ${left.loose === 1 ? "commit" : "commits"} no branch holds`
      : null,
  ].filter((reason) => reason !== null);
};

/** Where a task's work ended up, as whoever looks the task over reads it. */
export type WorkReport = {
  /**
   * The branches holding the task's work, the worktree's own first, each
   * with the commits the task made on it, as git shows them.
   */
  readonly branches: readonly { readonly name: string; readonly commits: Commits | null }[];
  /** Why the worktree stayed, from `reasonsToKeep`. */
  readonly kept: readonly string[];
  readonly cwd: string;
  /** Whether the agent stashed work, which every worktree of the checkout shares. */
  readonly stashed: boolean;
  /** Anything else whoever looks the work over should know, such as the checkout moving. */
  readonly notes: readonly (string | null)[];
};

/**
 * Says where a task's work is, and what git shows of it, or `null` when it
 * left nothing anywhere.
 */
export const reportOf = ({ branches, kept, cwd, stashed, notes }: WorkReport): string | null => {
  const named = branches.map(({ name, commits }) =>
    commits === null ? name : `${name} (${describeCommits(commits)})`,
  );
  const where =
    named.length === 0
      ? null
      : `Its work is on the ${named.length === 1 ? "branch" : "branches"} ${listOf(named)}`;
  const sentence =
    where === null
      ? kept.length === 0
        ? null
        : `It left ${listOf(kept)} in ${cwd}.`
      : kept.length === 0
        ? `${where}.`
        : `${where}, with ${listOf(kept)} left in ${cwd}.`;
  const stash = stashed ? "It stashed work too, which is in the checkout's stash list." : null;
  const report = [sentence, stash, ...notes].filter((part) => part !== null).join(" ");

  return report.length > 0 ? report : null;
};
