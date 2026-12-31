import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { checkoutCritter } from "@punktown/crib";
import { olderTaskDefaults } from "@punktown/models";

import {
  burrow,
  desktopRunner,
  fakeComputer,
  giveBack,
  holding,
  renderCheckouts,
} from "./ComputerCheckouts.test-utils";

/**
 * A checkout git knows, as git answers about it: each snapshot made is the
 * commit `snapshot`, made from the commit `head`, and the rest is `shows`.
 */
const gitOf =
  (shows: Readonly<Record<string, string>> = {}) =>
  async (_cwd: string, args: readonly string[]): Promise<string> => {
    const [command, ...rest] = args;

    if (command === "rev-parse" && rest[0] === "--git-path") {
      return `.git/${rest[1]}`;
    }

    if (command === "commit-tree") {
      return "snapshot";
    }

    return shows[args.join(" ")] ?? "";
  };

const task = (home: string, more: object = {}) => ({
  id: "flaky",
  critterId: home,
  title: "Fix the flaky clock test",
  state: "queued" as const,
  order: 0,
  updatedAtMs: 0,
  ...olderTaskDefaults,
  ...more,
});

/** Adds the burrow checkout and says which critter lives in it. */
const addBurrow = async ({ cribs, user }: ReturnType<typeof renderCheckouts>) => {
  const { home } = await checkoutCritter("machine-a", burrow);

  await user.click(screen.getByRole("button", { name: "Add a checkout…" }));
  await waitFor(() => expect(desktopRunner(cribs, home)).toBeDefined());

  return home;
};

afterEach(() => {
  window.localStorage.clear();
  giveBack.mockClear();
});

describe("ComputerCheckouts, taking work back", () => {
  it("keeps a checkpoint of the checkout before and after a task, leaving the person's staging be", async () => {
    const computer = fakeComputer();

    computer.machine.git.mockImplementation(gitOf({ "rev-parse --verify HEAD": "a1b2c3d" }));
    computer.runAgent.mockResolvedValue({ ok: true, summary: "Fixed it." });
    const view = renderCheckouts(computer);
    const home = await addBurrow(view);

    view.change(holding(view.cribs, home, (crib) => ({ tasks: [...crib.tasks, task(home)] })));

    await waitFor(() =>
      expect(computer.machine.git).toHaveBeenCalledWith(burrow, [
        "update-ref",
        "refs/punktown/tasks/flaky/after",
        "snapshot",
      ]),
    );
    expect(computer.machine.git).toHaveBeenCalledWith(burrow, [
      "update-ref",
      "refs/punktown/tasks/flaky/before",
      "snapshot",
    ]);

    // Each snapshot is made with a scratch index, copied from the person's and gone after.
    const adds = computer.machine.git.mock.calls.filter(([, args]) => args[0] === "add");
    const scratch = adds[0]?.[2]?.GIT_INDEX_FILE ?? "";

    expect(adds).toHaveLength(2);
    expect(scratch).toMatch(new RegExp(`^${burrow}/\\.git/punktown-checkpoint-.+\\.index$`));
    expect(computer.machine.copy).toHaveBeenCalledWith(`${burrow}/.git/index`, scratch);
    expect(computer.machine.remove).toHaveBeenCalledWith(scratch);
  });

  it("takes a finished task's changes back when asked, removing the files it made", async () => {
    const computer = fakeComputer();

    computer.machine.git.mockImplementation(
      gitOf({
        "rev-parse --verify --quiet refs/punktown/tasks/flaky/before": "before",
        "rev-parse --verify --quiet refs/punktown/tasks/flaky/after": "after",
        "rev-parse before^": "a1b2c3d",
        "rev-parse after^": "a1b2c3d",
        "rev-parse HEAD": "a1b2c3d",
        // It changed clock.ts and made clock.test.ts, and nobody has touched either since.
        "diff --name-only --no-renames -z before after": "clock.ts\0clock.test.ts\0",
        "ls-tree -r -z --name-only before -- clock.ts clock.test.ts": "clock.ts\0",
        "branch --show-current": "main",
      }),
    );
    const view = renderCheckouts(computer);
    const home = await addBurrow(view);
    const asked = { by: "pip", atMs: Date.now(), said: null };

    view.change(
      holding(view.cribs, home, (crib) => ({
        tasks: [...crib.tasks, task(home, { state: "done", undo: asked })],
      })),
    );

    await waitFor(() =>
      expect(view.cribs.answerUndo).toHaveBeenCalledWith(
        "crib-1",
        "flaky",
        "Put 2 files back as they were before it: clock.ts and clock.test.ts.",
      ),
    );
    expect(computer.machine.git).toHaveBeenCalledWith(burrow, [
      "restore",
      "--source=before",
      "--worktree",
      "--",
      "clock.ts",
    ]);
    expect(computer.machine.remove).toHaveBeenCalledWith(`${burrow}/clock.test.ts`);
    expect(computer.runAgent).not.toHaveBeenCalled();
  });
});
