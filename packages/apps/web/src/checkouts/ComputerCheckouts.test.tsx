import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { checkoutCritter } from "@punktown/crib";
import { type AgentOutcome, knownAgents } from "@punktown/crib/agents";
import { olderTaskDefaults } from "@punktown/models";

import { pip } from "../account/fakeAccounts.test-utils";
import {
  bridge,
  burrow,
  desktopRunner,
  fakeComputer,
  giveBack,
  holding,
  renderCheckouts,
} from "./ComputerCheckouts.test-utils";

afterEach(() => {
  window.localStorage.clear();
  giveBack.mockClear();
});

describe("ComputerCheckouts", () => {
  it("moves a checkout's critter in once it's added, and runs it as this desktop app", async () => {
    const { cribs, user } = renderCheckouts();
    const critter = await checkoutCritter("machine-a", burrow);

    await user.click(await screen.findByRole("button", { name: "Add a checkout…" }));

    await waitFor(() =>
      expect(cribs.moveIn).toHaveBeenCalledWith(
        "crib-1",
        { ...critter, id: critter.home },
        expect.anything(),
      ),
    );
    expect(await screen.findByText(burrow)).toBeInTheDocument();
    expect(screen.getByText("Waiting for its terminal or desktop app")).toBeInTheDocument();
    expect(desktopRunner(cribs, critter.home)).toMatchObject({ uid: pip.uid, capacity: 1 });
  });

  it("runs the critter's tasks with the chosen agent in its checkout, measuring each with git", async () => {
    let finish: (outcome: AgentOutcome) => void = () => {};
    const computer = fakeComputer();
    // The task makes one commit, as git shows it.
    const shows: Readonly<Record<string, string>> = {
      "rev-parse --verify HEAD": "a1b2c3d",
      "branch --show-current": "main",
      "rev-list --count a1b2c3d..HEAD": "1",
      "rev-parse --short HEAD": "e4f5a6b",
      "diff --name-only -z a1b2c3d...HEAD": "clock.test.ts\0",
    };

    computer.machine.git.mockImplementation(async (_cwd, args) => shows[args.join(" ")] ?? "");
    const { cribs, change, user } = renderCheckouts(computer);
    const { home } = await checkoutCritter("machine-a", burrow);

    computer.runAgent.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    await user.click(screen.getByRole("button", { name: "Codex" }));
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
          },
        ],
      })),
    );

    await waitFor(() =>
      expect(computer.runAgent).toHaveBeenCalledWith(
        knownAgents.find(({ id }) => id === "codex")?.launch,
        expect.objectContaining({
          prompt: expect.stringMatching(/^Fix the flaky clock test\n\n/),
          cwd: burrow,
          mcpServers: [bridge],
        }),
      ),
    );
    expect(computer.hostCribTools).toHaveBeenCalledWith(
      { cribId: "crib-1", critterId: home, uid: pip.uid },
      expect.objectContaining({ goTo: expect.any(Function) }),
      expect.any(Function),
    );
    // It took this computer's turn to run an agent first, shared with its terminals.
    expect(computer.turns.take).toHaveBeenCalledOnce();
    expect(await screen.findByText("Working on: Fix the flaky clock test")).toBeInTheDocument();

    // A tool its agent uses sends its critter to where it's used first.
    const errands = computer.hostCribTools.mock.calls[0][1];
    const calling = new AbortController();
    const using = errands.run(
      "Read a note",
      calling.signal,
      () => errands.goTo({ kind: "filing-cabinet" }),
      () => null,
    );

    await waitFor(() =>
      expect(cribs.setErrand).toHaveBeenCalledWith(
        "crib-1",
        expect.objectContaining({ kind: "desktop" }),
        home,
        expect.objectContaining({ tool: "Read a note", yard: "filing-cabinet" }),
        null,
      ),
    );
    calling.abort();
    await expect(using).rejects.toThrow("called off");
    expect(screen.getByText("In your desktop app")).toBeInTheDocument();
    // A task under way keeps its agent.
    expect(screen.getByRole("button", { name: "Claude" })).toBeDisabled();

    finish({ ok: true, summary: "Fixed the race in the clock test." });

    // The Crib page shows the agent's last line: what the work cost, once it's done.
    expect(await screen.findByText("It took under a minute.")).toBeInTheDocument();
    expect(cribs.end).toHaveBeenCalledWith("crib-1", "flaky", {
      state: "done",
      report:
        "On the branch main, it made 1 commit, up to e4f5a6b, changing clock.test.ts.\n\n" +
        "Fixed the race in the clock test.",
      uid: pip.uid,
      spent: expect.objectContaining({ tokens: null, cost: null }),
    });
    expect(giveBack).toHaveBeenCalledOnce();
    expect(computer.machine.git).toHaveBeenCalledWith(burrow, ["branch", "--show-current"]);
  });

  it("remembers this computer's checkouts and agent for the next time the town opens", async () => {
    const { user, unmount } = renderCheckouts();

    await user.click(await screen.findByRole("button", { name: "Gemini" }));
    await user.click(screen.getByRole("button", { name: "Add a checkout…" }));
    expect(await screen.findByText(burrow)).toBeInTheDocument();
    unmount();

    renderCheckouts(fakeComputer([]));

    expect(await screen.findByText(burrow)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gemini" })).toHaveAttribute("aria-pressed", "true");
  });

  it("stops running a checkout, freeing its critter for its terminal", async () => {
    const computer = fakeComputer();
    const stopTools = vi.fn(async () => {});

    computer.hostCribTools.mockResolvedValue({ servers: [bridge], stop: stopTools });

    const { cribs, user } = renderCheckouts(computer);
    const { home } = await checkoutCritter("machine-a", burrow);

    await user.click(await screen.findByRole("button", { name: "Add a checkout…" }));
    await waitFor(() => expect(desktopRunner(cribs, home)).toBeDefined());
    await user.click(screen.getByRole("button", { name: /^Stop running burrow/ }));

    expect(screen.queryByText(burrow)).not.toBeInTheDocument();
    await waitFor(() =>
      expect(cribs.stopRunner).toHaveBeenCalledWith("crib-1", desktopRunner(cribs, home)?.id),
    );
    // Its agent's bridge to the crib's tools is hung up on too.
    expect(stopTools).toHaveBeenCalled();
  });

  it("sets how many agents work at once on this computer, its terminals' too", async () => {
    const computer = fakeComputer();
    const { user } = renderCheckouts(computer);

    expect(await screen.findByRole("button", { name: "4" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "2" }));
    expect(computer.setAgentsAtOnce).toHaveBeenLastCalledWith(2);
    expect(screen.getByRole("button", { name: "2" })).toHaveAttribute("aria-pressed", "true");

    computer.setAgentsAtOnce.mockRejectedValueOnce(new Error("read-only"));
    await user.click(screen.getByRole("button", { name: "Any" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't save. Try again.");
    expect(screen.getByRole("button", { name: "2" })).toHaveAttribute("aria-pressed", "true");
  });

  it("offers a limit set in a terminal beside the usual ones", async () => {
    const computer = fakeComputer();

    computer.agentsAtOnce.mockResolvedValue(5);
    renderCheckouts(computer);

    expect(await screen.findByRole("button", { name: "5" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("says when the folder chosen already runs here, and does nothing if none is", async () => {
    const { cribs, user } = renderCheckouts(fakeComputer([burrow, burrow]));

    await user.click(await screen.findByRole("button", { name: "Add a checkout…" }));
    expect(await screen.findByText(burrow)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add a checkout…" }));

    expect(await screen.findByText("That checkout already runs here.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add a checkout…" }));

    expect(screen.queryByText("That checkout already runs here.")).not.toBeInTheDocument();
    expect(cribs.moveIn).toHaveBeenCalledTimes(1);
  });

  it("says so when this computer's id can't be read", async () => {
    const computer = fakeComputer();

    computer.machineId.mockRejectedValueOnce(new Error("EACCES"));
    renderCheckouts(computer);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This computer's id couldn't be read, so no checkout can run.",
    );
    expect(screen.queryByRole("button", { name: "Add a checkout…" })).not.toBeInTheDocument();
  });
});
