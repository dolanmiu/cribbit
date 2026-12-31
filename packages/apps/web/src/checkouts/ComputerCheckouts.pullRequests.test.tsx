import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { checkoutCritter } from "@punktown/crib";
import { olderTaskDefaults } from "@punktown/models";

import { pip } from "../account/fakeAccounts.test-utils";
import {
  burrow,
  desktopRunner,
  fakeComputer,
  giveBack,
  holding,
  renderCheckouts,
  worktreesFolder,
} from "./ComputerCheckouts.test-utils";

const pullRequest = "https://github.com/meadow/burrow/pull/7";

/**
 * A computer whose git answers as a checkout would for a task that commits
 * once on its own branch, in a worktree made for it, and whose `gh` opens a
 * pull request for that branch.
 */
const committingComputer = (home: string) => {
  const computer = fakeComputer();
  let branch: string | null = null;

  computer.machine.git.mockImplementation(async (_cwd, args) => {
    const said = args.join(" ");

    if (said.startsWith("worktree add -b")) {
      branch = args[3] ?? null;
      return "";
    }

    const answers: [string, string][] = [
      ["rev-parse --verify refs/remotes/origin/HEAD", "a1b2c3d"],
      [`branch --list ${branch}`, branch ?? ""],
      ["branch --show-current", branch ?? ""],
      ["rev-list --count a1b2c3d..", "1"],
      ["rev-parse --short", "e4f5a6b"],
      ["diff --name-only", "clock.test.ts\0"],
    ];

    return answers.find(([asked]) => said.startsWith(asked))?.[1] ?? "";
  });
  computer.machine.exists.mockImplementation(
    async (path) => branch !== null && path === `${worktreesFolder}/${home}/flaky/.git`,
  );
  computer.machine.gh.mockImplementation(async (_cwd, args) =>
    args[1] === "create" ? pullRequest : "",
  );

  return computer;
};

afterEach(() => {
  window.localStorage.clear();
  giveBack.mockClear();
});

describe("ComputerCheckouts, delivering work", () => {
  it("does work asking for a pull request in a worktree, and leaves the pull request as its keepsake", async () => {
    const { home } = await checkoutCritter("machine-a", burrow);
    const computer = committingComputer(home);
    const { cribs, change, user } = renderCheckouts(computer);

    await user.click(screen.getByRole("button", { name: "Add a checkout…" }));
    await waitFor(() => expect(desktopRunner(cribs, home)).toBeDefined());
    change(
      holding(cribs, home, (crib) => ({
        tasks: [
          ...crib.tasks,
          {
            id: "flaky",
            critterId: home,
            title: "Fix the flaky clock test",
            state: "queued",
            order: 0,
            updatedAtMs: 0,
            ...olderTaskDefaults,
            pullRequest: true,
          },
        ],
      })),
    );

    await waitFor(() =>
      expect(cribs.keepsakes.leave).toHaveBeenCalledWith(
        "crib-1",
        pip.uid,
        expect.objectContaining({ taskId: "flaky", place: "web", where: pullRequest }),
      ),
    );
    // Its agent worked in the worktree, on a branch from what the remote has.
    expect(computer.runAgent).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ cwd: `${worktreesFolder}/${home}/flaky` }),
    );
    expect(computer.machine.git.mock.calls.map(([cwd, args]) => [cwd, args])).toContainEqual([
      burrow,
      [
        "worktree",
        "add",
        "-b",
        expect.stringMatching(/^punktown\/fix-the-flaky-clock-test-flaky/),
        `${worktreesFolder}/${home}/flaky`,
        "a1b2c3d",
      ],
    ]);
    expect(computer.machine.gh).toHaveBeenCalledWith(burrow, expect.arrayContaining(["create"]));
    expect(cribs.end).toHaveBeenCalledWith(
      "crib-1",
      "flaky",
      expect.objectContaining({
        state: "done",
        report: expect.stringContaining(`Opened a pull request for it: ${pullRequest}`),
      }),
    );
  });
});
