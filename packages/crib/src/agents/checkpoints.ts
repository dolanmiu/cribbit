import type { Checkpoints } from "./checkoutPlace";
import { filesOf } from "./gitFacts";
import type { UndoWork } from "./undoing";
import type { Machine } from "./worktrees/machine";
import { isAbsolutePath, within } from "./worktrees/paths";

/** What keeping checkpoints and taking work back reach on the runner's computer. */
export type CheckpointMachine = Pick<Machine, "git" | "copy" | "remove">;

/** How many of the checkout's latest tasks keep their checkpoints, to be taken back. */
export const checkpointsKept = 20;

/** Where a task's checkpoints are kept: hidden refs no branch list or log shows. */
const checkpointRefs = "refs/punktown/tasks";

type End = "before" | "after";

const refOf = (taskId: string, end: End): string => `${checkpointRefs}/${taskId}/${end}`;

/** Who a checkpoint's commit is by, whatever git config the computer has. */
const checkpointAuthor = {
  GIT_AUTHOR_NAME: "PunkTown",
  GIT_AUTHOR_EMAIL: "punktown@localhost",
  GIT_COMMITTER_NAME: "PunkTown",
  GIT_COMMITTER_EMAIL: "punktown@localhost",
};

/** A path git gives, which is the checkout's own unless it's absolute. */
const inCheckout = (checkout: string, path: string): string =>
  isAbsolutePath(path) ? path : within(checkout, path);

/**
 * Everything in the checkout but what git ignores, as a commit on top of
 * HEAD: what's committed, staged, changed and new alike. It's made with a
 * scratch index beside the person's own, so their staging is left as it is,
 * starting from a copy of theirs so git reads again only what changed. The
 * copy is as old as theirs: git reads a file changed in the same second as
 * its index again, and a newer index would hide a change that kept its size.
 */
const snapshot = async (checkout: string, machine: CheckpointMachine): Promise<string> => {
  const { git } = machine;
  const [own, scratch] = (
    await Promise.all(
      ["index", `punktown-checkpoint-${crypto.randomUUID()}.index`].map((name) =>
        git(checkout, ["rev-parse", "--git-path", name]),
      ),
    )
  ).map((path) => inCheckout(checkout, path));
  const env = { ...checkpointAuthor, GIT_INDEX_FILE: scratch };

  try {
    // A checkout with nothing staged yet has no index to start from.
    await machine.copy(own, scratch).catch(() => {});
    await git(checkout, ["add", "--all"], env);
    const tree = await git(checkout, ["write-tree"], env);

    return await git(
      checkout,
      ["commit-tree", tree, "-p", "HEAD", "-m", "PunkTown checkpoint"],
      env,
    );
  } finally {
    await machine.remove(scratch);
  }
};

/**
 * Keeps the checkout as it stands as task `taskId`'s checkpoint, before or
 * after its work, so its changes can be taken back later. Only the latest
 * tasks' are kept, since each holds new files' contents too.
 */
export const keepCheckpoint = async (
  checkout: string,
  taskId: string,
  end: End,
  machine: CheckpointMachine,
): Promise<void> => {
  const runGit = machine.git;

  await runGit(checkout, ["update-ref", refOf(taskId, end), await snapshot(checkout, machine)]);

  const kept = await runGit(checkout, [
    "for-each-ref",
    "--sort=-committerdate",
    "--format=%(refname)",
    `${checkpointRefs}/`,
  ]);
  const tasks = [
    ...new Set(
      kept
        .split("\n")
        .filter(Boolean)
        .map((ref) => ref.split("/")[3]),
    ),
  ];

  await Promise.all(
    tasks
      .slice(checkpointsKept)
      .flatMap((old) => [refOf(old, "before"), refOf(old, "after")])
      .map((ref) => runGit(checkout, ["update-ref", "-d", ref])),
  );
};

/** The paths `from` and `to` differ in, as git lists them, which may hold any character. */
const pathsBetween = async (
  checkout: string,
  runGit: CheckpointMachine["git"],
  from: string,
  to: string,
): Promise<string[]> =>
  (await runGit(checkout, ["diff", "--name-only", "--no-renames", "-z", from, to]))
    .split("\0")
    .filter(Boolean);

const noCheckpoint =
  "No checkpoint of the checkout was kept from before it on this computer, so there's nothing " +
  "here to take back. Work done on a branch of its own is dropped by deleting the branch.";

/**
 * Takes a task's changes back in the checkout, from the checkpoints kept
 * before and after it, losing nothing anyone did since:
 *
 * - **Only while the checkout is where the task left it.** Once someone has
 *   committed since, or moved to another branch, the work is theirs, and
 *   nothing is touched.
 * - **Only files nobody changed since.** Each file the task changed goes back
 *   to how it was before it, new ones taken away; a file changed after the
 *   task finished is left as it is, and named.
 * - **Its commits too.** The branch moves back to where the task found it,
 *   keeping what's in the files, so the commits' changes go with the rest.
 *
 * The checkpoints go once they're used, so work is taken back once.
 */
export const undoIn =
  (checkout: string, machine: CheckpointMachine): UndoWork =>
  async ({ id }) => {
    const runGit = machine.git;
    const pointAt = (end: End) =>
      runGit(checkout, ["rev-parse", "--verify", "--quiet", refOf(id, end)]).catch(() => "");
    const [before, after] = await Promise.all([pointAt("before"), pointAt("after")]);

    if (before === "" || after === "") {
      return noCheckpoint;
    }

    const [headBefore, headAfter, head] = await Promise.all(
      [`${before}^`, `${after}^`, "HEAD"].map((ref) => runGit(checkout, ["rev-parse", ref])),
    );

    if (head !== headAfter) {
      return (
        "The checkout has moved on since it finished, with commits or another branch, so its " +
        "changes are left as they are."
      );
    }

    const changed = await pathsBetween(checkout, runGit, before, after);
    const since = new Set(
      await pathsBetween(checkout, runGit, after, await snapshot(checkout, machine)),
    );
    const back = changed.filter((path) => !since.has(path));
    const left = changed.filter((path) => since.has(path));
    const inBefore = new Set(
      back.length === 0
        ? []
        : (await runGit(checkout, ["ls-tree", "-r", "-z", "--name-only", before, "--", ...back]))
            .split("\0")
            .filter(Boolean),
    );
    const restored = back.filter((path) => inBefore.has(path));
    const made = back.filter((path) => !inBefore.has(path));
    const commits =
      headBefore === headAfter
        ? 0
        : Number(await runGit(checkout, ["rev-list", "--count", `${headBefore}..${headAfter}`]));

    if (commits > 0) {
      await runGit(checkout, ["reset", "--quiet", "--soft", headBefore]);
    }

    if (back.length > 0) {
      // The person's staging of these files goes back to how the branch had them.
      await runGit(checkout, ["reset", "--quiet", headBefore, "--", ...back]);
    }

    if (restored.length > 0) {
      await runGit(checkout, ["restore", `--source=${before}`, "--worktree", "--", ...restored]);
    }

    await Promise.all(made.map((path) => machine.remove(within(checkout, path))));
    await Promise.all(
      (["before", "after"] as const).map((end) =>
        runGit(checkout, ["update-ref", "-d", refOf(id, end)]),
      ),
    );

    const branch = await runGit(checkout, ["branch", "--show-current"]);
    const lines = [
      commits === 0
        ? null
        : `Took back its ${commits === 1 ? "commit" : `${commits} commits`}, moving ` +
          `${branch === "" ? "HEAD" : branch} back to ${headBefore.slice(0, 7)}.`,
      back.length === 0
        ? null
        : back.length === 1
          ? `Put ${filesOf(back)} back as it was before it.`
          : `Put ${back.length} files back as they were before it: ${filesOf(back)}.`,
      left.length === 0
        ? null
        : `Left ${filesOf(left)} as ${left.length === 1 ? "it is" : "they are"}, since ` +
          `${left.length === 1 ? "it" : "they"} changed after it finished.`,
    ].filter((line) => line !== null);

    return lines.length > 0
      ? lines.join(" ")
      : "It changed nothing in the checkout, so there was nothing to take back.";
  };

/**
 * Keeps checkpoints of `checkout` around each task its own critter does
 * there, for `checkoutPlaceOf`, so the task can be taken back with `undoIn`.
 */
export const checkpointsIn =
  (checkout: string, machine: CheckpointMachine): Checkpoints =>
  (taskId, end) =>
    keepCheckpoint(checkout, taskId, end, machine);
