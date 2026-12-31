import type { Git } from "../gitFacts";

/** Runs `gh`, GitHub's command line, in `cwd`, giving back what it printed. */
export type Gh = (cwd: string, args: readonly string[]) => Promise<string>;

/** How a command run on the computer ended, and the end of what it printed. */
export type Ran =
  | { readonly ended: "exited"; readonly code: number | null; readonly output: string }
  | { readonly ended: "timedOut"; readonly output: string }
  | { readonly ended: "couldNotStart"; readonly why: string };

/**
 * What keeping worktrees and checkpoints reaches on the runner's computer, which `@punktown/crib`
 * can't touch itself, since it runs in a browser's window as well: the
 * terminal does each with Node, and the desktop app asks its Rust side.
 *
 * A program that isn't installed rejects with an error whose `code` is
 * `ENOENT`, as Node's do, so a report can say so.
 */
export type Machine = {
  readonly git: Git;
  readonly gh: Gh;
  /** Whether there's anything at `path`. */
  readonly exists: (path: string) => Promise<boolean>;
  /** The text of the file at `path`, or `null` when there's no file there. */
  readonly readText: (path: string) => Promise<string | null>;
  /**
   * Copies the file or folder at `from` to `to`, leaving anything already there as it is.
   * Each file keeps when it was last changed, which git goes by in a copy of its index.
   */
  readonly copy: (from: string, to: string) => Promise<void>;
  /**
   * Whether `copy` is still as `original` is: a folder always counts as
   * unchanged, and a file does while its bytes match.
   */
  readonly unchanged: (copy: string, original: string) => Promise<boolean>;
  /** Removes the file at `path`, if there's one there. */
  readonly remove: (path: string) => Promise<void>;
  /**
   * Runs `command` through the shell in `cwd`, as the leader of a process
   * group, ending it and anything it left running once it exits or has run
   * for `limitMs`, keeping the last `keep` characters it printed.
   */
  readonly run: (
    command: string,
    cwd: string,
    limits: { readonly limitMs: number; readonly keep: number },
  ) => Promise<Ran>;
};
