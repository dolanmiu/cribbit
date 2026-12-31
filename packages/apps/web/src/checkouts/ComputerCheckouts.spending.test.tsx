import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { checkoutCritter } from "@punktown/crib";
import { monthOf, type SpendEntry } from "@punktown/crib/spending";
import { olderTaskDefaults } from "@punktown/models";

import {
  burrow,
  desktopRunner,
  fakeComputer,
  holding,
  renderCheckouts,
} from "./ComputerCheckouts.test-utils";

afterEach(() => window.localStorage.clear());

const call = (over: Partial<SpendEntry>): SpendEntry => ({
  atMs: Date.now(),
  cribId: "crib-1",
  critterId: "burrow",
  critter: "burrow",
  agent: "claude",
  kind: "task",
  key: null,
  spent: { seconds: 720, tokens: 48_000, cost: { amount: 0.84, currency: "USD" } },
  ...over,
});

describe("what this computer's agents cost", () => {
  it("shows the month's total, split by agent, critter or what it was for", async () => {
    const computer = fakeComputer();

    computer.spending.read.mockResolvedValue([
      call({}),
      call({
        kind: "ownTime",
        critterId: "fern",
        critter: "Fern",
        agent: "gemini",
        spent: { seconds: 5, tokens: 900, cost: null },
      }),
    ]);
    const { user } = renderCheckouts(computer);
    const spending = within(await screen.findByRole("group", { name: /^Cost in / }));

    expect(spending.getByText("2 calls: 12 min, 49k tokens, and $0.84")).toBeInTheDocument();

    expect(computer.spending.read).toHaveBeenCalledWith(monthOf(Date.now()));
    expect(spending.getByText("Claude")).toBeInTheDocument();
    expect(spending.getByText("1 call: under a minute and 900 tokens")).toBeInTheDocument();
    expect(
      spending.getByText("1 call gave tokens but no price, so the money leaves them out."),
    ).toBeInTheDocument();

    await user.click(spending.getByRole("button", { name: "Critter" }));
    expect(spending.getByText("Fern")).toBeInTheDocument();
    expect(spending.queryByText("Claude")).not.toBeInTheDocument();

    await user.click(spending.getByRole("button", { name: "What for" }));
    expect(spending.getByText("Their own time and chats")).toBeInTheDocument();
  });

  it("says so when nothing has been spent, or it can't be read", async () => {
    const { unmount } = renderCheckouts();

    expect(await screen.findByText(/^Nothing yet\./)).toBeInTheDocument();
    unmount();

    const computer = fakeComputer();

    computer.spending.read.mockRejectedValue(new Error("denied"));
    renderCheckouts(computer);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "What the agents here have cost couldn't be read.",
    );
  });

  it("writes down what a task's agent cost as it ends", async () => {
    const computer = fakeComputer();
    const cost = { amount: 1.5, currency: "USD" };

    computer.runAgent.mockResolvedValue({
      ok: true,
      summary: "Fixed it.",
      spent: { tokens: 5000, cost },
    });
    const { cribs, change, user } = renderCheckouts(computer);
    const { home } = await checkoutCritter("machine-a", burrow);

    await user.click(await screen.findByRole("button", { name: "Add a checkout…" }));
    await waitFor(() => expect(desktopRunner(cribs, home)).toBeDefined());
    change(
      holding(cribs, home, () => ({
        tasks: [
          {
            id: "task-1",
            critterId: home,
            title: "Fix the flaky clock test",
            state: "queued",
            order: 1,
            updatedAtMs: 0,
            ...olderTaskDefaults,
          },
        ],
      })),
    );

    await waitFor(() =>
      expect(computer.spending.add).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          critterId: home,
          critter: "burrow",
          agent: "claude",
          kind: "task",
          spent: expect.objectContaining({ tokens: 5000, cost }),
        }),
      ),
    );
  });
});
