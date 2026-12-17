import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { checkoutCritter } from "@cribbit/crib";
import { type AgentOutcome, type AgentTurns, knownAgents } from "@cribbit/crib/agents";
import { olderTaskDefaults } from "@cribbit/models";

import { pip } from "../account/fakeAccounts.test-utils";
import type { CribSnapshot, CribStore } from "../crib/cribSnapshot";
import { createFakeCribs } from "../crib/fakeCribs.test-utils";
import { whereCrittersRun } from "../crib/runner/whereCrittersRun";
import { sampleCrib, sampleRunner } from "../crib/sampleCrib.test-utils";
import { HereCheckouts } from "../LifeHud/OptionsDialog/CribPanel/HereCheckouts/HereCheckouts";
import { ComputerCheckouts } from "./ComputerCheckouts";
import type { ThisComputer } from "./thisComputer";

const burrow = "/Users/pip/git/burrow";

/** How an agent reaches the crib's tools, as this computer hosts them. */
const bridge = { name: "cribbit", command: "/usr/local/bin/node", args: [], env: [] };

/** How a turn to run an agent is given back, once its task ends. */
const giveBack = vi.fn();

/** A computer whose folder picker hands over `folders` in turn, then nothing. */
const fakeComputer = (folders: string[] = [burrow]) => {
  return {
    machineId: vi.fn(async () => "machine-a"),
    chooseCheckout: vi.fn(async () => folders.shift() ?? null),
    runAgent: vi.fn<ThisComputer["runAgent"]>(async () => ({ ok: true, summary: "Fixed it." })),
    hostCribTools: vi.fn<ThisComputer["hostCribTools"]>(async () => ({
      servers: [bridge],
      stop: async () => {},
    })),
    // Each checkout is a folder git doesn't know, unless a test says otherwise.
    git: vi.fn<ThisComputer["git"]>(async () => {
      throw new Error("fatal: not a git repository");
    }),
    turns: { take: vi.fn<AgentTurns["take"]>(async () => giveBack) },
    agentsAtOnce: vi.fn(async (): Promise<number | null> => 4),
    setAgentsAtOnce: vi.fn<ThisComputer["setAgentsAtOnce"]>(async () => {}),
  } satisfies ThisComputer;
};

/** The crib as the meadow follows it, with the Crib page's checkouts open over it. */
const Watching = ({ cribs, computer }: { cribs: CribStore; computer: ThisComputer }) => {
  const [crib, setCrib] = useState<CribSnapshot | null>(null);

  useEffect(() => cribs.watch("crib-1", setCrib, () => {}), [cribs]);

  return (
    crib && (
      <ComputerCheckouts account={pip} computer={computer} crib={crib} cribs={cribs}>
        <HereCheckouts places={whereCrittersRun(crib, pip.uid, Date.now())} />
      </ComputerCheckouts>
    )
  );
};

const renderCheckouts = (computer = fakeComputer()) => {
  const fake = createFakeCribs(sampleCrib());
  const view = render(<Watching computer={computer} cribs={fake.cribs} />);

  return { ...fake, ...view, computer, user: userEvent.setup() };
};

/** The desktop runner this computer started for the checkout with `home`. */
const desktopRunner = (cribs: ReturnType<typeof createFakeCribs>["cribs"], home: string) => {
  const call = cribs.perform.mock.calls.find(
    ([, runner]) => runner.kind === "desktop" && runner.home === home,
  );

  return call?.[1];
};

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
      expect(cribs.moveIn).toHaveBeenCalledWith("crib-1", critter, expect.anything()),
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

    computer.git.mockImplementation(async (_cwd, args) => shows[args.join(" ")] ?? "");
    const { cribs, change, user } = renderCheckouts(computer);
    const { home } = await checkoutCritter("machine-a", burrow);

    computer.runAgent.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    await user.click(screen.getByRole("button", { name: "Codex" }));
    await user.click(screen.getByRole("button", { name: "Add a checkout…" }));
    await waitFor(() => expect(desktopRunner(cribs, home)).toBeDefined());

    const runnerId = desktopRunner(cribs, home)?.id ?? "";
    const crib = sampleCrib();
    const movedIn = sampleCrib().critters[0];

    change({
      ...crib,
      runners: [sampleRunner({ id: runnerId, kind: "desktop", home, capacity: 1 })],
      critters: [
        ...crib.critters,
        { ...movedIn, id: home, name: "burrow", home, status: "complete", runner: runnerId },
      ],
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
    });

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
      expect.any(Function),
    );
    // It took this computer's turn to run an agent first, shared with its terminals.
    expect(computer.turns.take).toHaveBeenCalledOnce();
    expect(await screen.findByText("Working on: Fix the flaky clock test")).toBeInTheDocument();

    // A piece its agent works at through the crib's tools sends its critter there.
    computer.hostCribTools.mock.calls[0][1]("kanban-1");
    await waitFor(() =>
      expect(cribs.setActivity).toHaveBeenCalledWith(
        "crib-1",
        expect.objectContaining({ kind: "desktop" }),
        home,
        null,
        "kanban-1",
      ),
    );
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
    expect(computer.git).toHaveBeenCalledWith(burrow, ["branch", "--show-current"]);
  });

  it("remembers this computer's checkouts and agent for the next time the crib opens", async () => {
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
