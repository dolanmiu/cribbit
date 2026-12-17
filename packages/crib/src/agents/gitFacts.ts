/**
 * Runs git in `cwd`, giving back what it printed, but for the line end. Only
 * the end is trimmed: `--porcelain` starts some entries with a space. Each
 * runner runs git its own way: the terminal itself, and the desktop app
 * through its Rust side, since a web view can't start a program.
 */
export type Git = (
  cwd: string,
  args: readonly string[],
  /** Variables to run it with beside the person's own, such as a scratch index. */
  env?: Readonly<Record<string, string>>,
) => Promise<string>;

/** How many files a report names before it stops counting them out. */
const namedFiles = 5;

/** `files`, the first few by name, as a report lists them. */
export const filesOf = (files: readonly string[]): string => {
  const named = files.slice(0, namedFiles);
  const more = files.length - named.length;

  if (more > 0) {
    return `${named.join(", ")} and ${more} more`;
  }

  return named.length <= 1
    ? named.join("")
    : `${named.slice(0, -1).join(", ")} and ${named.at(-1)}`;
};

/** The commits a task made, as git shows them rather than as its agent tells it. */
export type Commits = {
  readonly count: number;
  /** The last of them, abbreviated, for anyone looking it up or starting from it. */
  readonly head: string;
  /** The files they change, from the top of the repository. */
  readonly files: readonly string[];
};

/** The commits `ref` has since `base`, or `null` when it has none. */
export const commitsSince = async (
  at: string,
  runGit: Git,
  base: string,
  ref: string,
): Promise<Commits | null> => {
  const count = Number(await runGit(at, ["rev-list", "--count", `${base}..${ref}`]));

  if (count === 0) {
    return null;
  }

  const head = await runGit(at, ["rev-parse", "--short", ref]);
  // Three dots: what `ref` changed since it left `base`, whatever `base` did since.
  const files = (await runGit(at, ["diff", "--name-only", "-z", `${base}...${ref}`]))
    .split("\0")
    .filter((file) => file.length > 0);

  return { count, head, files };
};

/** What `commits` come to, in a few words for a report. */
export const describeCommits = ({ count, head, files }: Commits): string => {
  const made = `${count} ${count === 1 ? "commit" : "commits"}, up to ${head}`;

  return files.length === 0 ? made : `${made}, changing ${filesOf(files)}`;
};

/**
 * Each file `git status` shows changed, new or deleted, with how it shows
 * it, counting every untracked file whatever the person's config hides.
 */
export const changedIn = async (at: string, runGit: Git): Promise<Map<string, string>> => {
  const entries = (await runGit(at, ["status", "--porcelain", "-z", "--untracked-files=all"]))
    .split("\0")
    .filter((entry) => entry.length > 0);
  const changed = new Map<string, string>();

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];

    changed.set(entry.slice(3), entry.slice(0, 2));

    // A rename or copy names the file it came from next, which isn't an entry of its own.
    if (entry.startsWith("R") || entry.startsWith("C")) {
      index += 1;
    }
  }

  return changed;
};
