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

afterEach(() => {
  window.localStorage.clear();
  giveBack.mockClear();
});

describe("ComputerCheckouts, with a crew", () => {
  it("runs a crew of critters from one checkout, the rest of the crew in worktrees", async () => {
    const computer = fakeComputer();
    const { home } = await checkoutCritter("machine-a", burrow);

    // A git checkout, whose worktrees git makes as it's asked.
    computer.machine.git.mockImplementation(async () => "");
    const { cribs, change, user, unmount } = renderCheckouts(computer);

    await user.click(screen.getByRole("button", { name: "Add a checkout…" }));
    await user.click(await screen.findByRole("button", { name: "More critters in burrow's crew" }));

    expect(await screen.findByText("A crew of 2")).toBeInTheDocument();
    // One runner, with room for the whole crew, and the crewmate moved in beside it.
    await waitFor(() => expect(desktopRunner(cribs, home)).toMatchObject({ capacity: 2 }));
    await waitFor(() =>
      expect(cribs.moveIn).toHaveBeenCalledWith(
        "crib-1",
        { id: `${home}-2`, home, name: "burrow 2", species: expect.any(String) },
        expect.anything(),
      ),
    );

    const runnerId = desktopRunner(cribs, home)?.id ?? "";

    change(
      holding(cribs, home, (crib) => ({
        critters: [
          ...crib.critters,
          { ...crib.critters.at(-1)!, id: `${home}-2`, name: "burrow 2", runner: runnerId },
        ],
        tasks: [
          ...crib.tasks,
          {
            id: "flaky",
            critterId: `${home}-2`,
            title: "Fix the flaky clock test",
            state: "queued",
            order: 0,
            updatedAtMs: 0,
            ...olderTaskDefaults,
          },
        ],
      })),
    );

    // The crewmate works apart from the checkout, in a worktree of the task's own.
    await waitFor(() =>
      expect(computer.runAgent).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ cwd: `${worktreesFolder}/${home}/flaky` }),
      ),
    );
    expect(computer.hostCribTools).toHaveBeenCalledWith(
      { cribId: "crib-1", critterId: `${home}-2`, uid: pip.uid },
      expect.objectContaining({ run: expect.any(Function) }),
      expect.any(Function),
    );

    // The crew is remembered with its checkout, for the next time the crib opens.
    unmount();
    renderCheckouts(fakeComputer([]));

    expect(await screen.findByText("A crew of 2")).toBeInTheDocument();
  });

  it("runs a checkout remembered before crews on its own", async () => {
    window.localStorage.setItem(`punktown:checkouts:${pip.uid}:crib-1`, JSON.stringify([burrow]));
    renderCheckouts();

    expect(await screen.findByText(burrow)).toBeInTheDocument();
    expect(screen.getByText("On its own")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fewer critters in burrow's crew" })).toBeDisabled();
  });
});
