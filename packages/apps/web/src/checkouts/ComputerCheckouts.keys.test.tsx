import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { checkoutCritter } from "@punktown/crib";
import type { AgentKey } from "@punktown/crib/keys";
import type { SpendEntry } from "@punktown/crib/spending";
import { olderTaskDefaults } from "@punktown/models";

import {
  burrow,
  desktopRunner,
  fakeComputer,
  fakeKeys,
  holding,
  renderCheckouts,
} from "./ComputerCheckouts.test-utils";

afterEach(() => window.localStorage.clear());

const work: AgentKey = {
  id: "work",
  name: "Work",
  agent: "claude",
  quota: { limit: 20, unit: "USD" },
};
const home: AgentKey = { id: "home", name: "Home", agent: "claude", quota: null };

const paid = ({ id, name }: AgentKey, amount: number): SpendEntry => ({
  atMs: Date.now(),
  cribId: "crib-1",
  critterId: "burrow",
  critter: "burrow",
  agent: "claude",
  kind: "task",
  key: { id, name },
  spent: { seconds: 60, tokens: 5000, cost: { amount, currency: "USD" } },
});

/** Opens the Crib page on a computer holding `keys` that have paid for `entries`. */
const openKeys = (keys: readonly AgentKey[], entries: readonly SpendEntry[] = []) => {
  const computer = { ...fakeComputer(), keys: fakeKeys(keys) };

  computer.spending.read.mockResolvedValue([...entries]);

  return { ...renderCheckouts(computer), computer };
};

describe("the API keys on this computer", () => {
  it("shows how much of its quota each has used, in words as well as a bar", async () => {
    openKeys([work, home], [paid(work, 17), paid(home, 3)]);
    const here = within(await screen.findByRole("group", { name: "API keys" }));

    expect(await here.findByText("$17.00 of $20.00, 85%")).toHaveTextContent("Nearly gone");
    expect(here.getByRole("meter", { name: "Work's quota used" })).toHaveAttribute(
      "aria-valuenow",
      "85",
    );
    expect(here.getByText("$3.00, no quota")).toBeInTheDocument();
    expect(here.getAllByRole("meter")).toHaveLength(1);
  });

  it("says when one is used up", async () => {
    openKeys([work], [paid(work, 21)]);
    const here = within(await screen.findByRole("group", { name: "API keys" }));

    expect(await here.findByText("$21.00 of $20.00, 105%")).toHaveTextContent(
      "Used up until next month",
    );
    expect(here.getByRole("meter")).toHaveAttribute("aria-valuenow", "100");
  });

  it("adds one, handing the key over once and keeping it out of the list", async () => {
    const { computer, user } = openKeys([]);
    const here = within(await screen.findByRole("group", { name: "API keys" }));

    await user.click(await here.findByRole("button", { name: "Add an API key…" }));
    const form = within(here.getByRole("form", { name: "Add an API key" }));

    await user.click(form.getByRole("button", { name: "Add" }));
    expect(form.getByText("Paste the API key.")).toBeInTheDocument();
    expect(computer.keys.save).not.toHaveBeenCalled();

    const secret = form.getByLabelText("API key");

    expect(secret).toHaveAttribute("type", "password");
    await user.type(form.getByLabelText("Name"), "Work");
    await user.type(secret, "sk-hush");
    await user.type(form.getByLabelText("Quota a month, in dollars"), "20");
    await user.click(form.getByRole("button", { name: "Add" }));

    expect(await here.findByText("$0.00 of $20.00, 0%")).toBeInTheDocument();
    expect(here.queryByRole("form", { name: "Add an API key" })).not.toBeInTheDocument();
    const [keys, secrets] = computer.keys.save.mock.calls[0];

    expect(keys).toEqual([{ ...work, id: expect.any(String) }]);
    expect(secrets).toEqual({ [keys[0].id]: "sk-hush" });
  });

  it("asks for a quota in tokens where the agent gives no price", async () => {
    const { user } = openKeys([]);
    const here = within(await screen.findByRole("group", { name: "API keys" }));

    await user.click(await here.findByRole("button", { name: "Add an API key…" }));
    await user.click(here.getByRole("button", { name: "Gemini" }));
    await user.type(here.getByLabelText("Quota a month, in tokens"), "$20");
    await user.click(here.getByRole("button", { name: "Add" }));

    expect(here.getByText("Write it in tokens, such as 5M.")).toBeInTheDocument();
  });

  it("changes a quota, uses one first, and forgets one only once it's sure", async () => {
    const { computer, user } = openKeys([work, home]);
    const here = within(await screen.findByRole("group", { name: "API keys" }));
    const quota = (await here.findAllByLabelText("Quota a month, in dollars"))[0];

    await user.clear(quota);
    await user.type(quota, "lots");
    await user.click(here.getByRole("button", { name: "Set Work's quota" }));
    expect(here.getByRole("alert")).toHaveTextContent("Write it in dollars, such as 20.");
    expect(computer.keys.save).not.toHaveBeenCalled();

    await user.clear(quota);
    await user.type(quota, "50");
    await user.click(here.getByRole("button", { name: "Set Work's quota" }));
    expect(await here.findByText("$0.00 of $50.00, 0%")).toBeInTheDocument();

    await user.click(here.getByRole("button", { name: "Use first" }));
    await waitFor(() =>
      expect(computer.keys.save).toHaveBeenLastCalledWith(
        [home, { ...work, quota: { limit: 50, unit: "USD" } }],
        undefined,
      ),
    );

    await user.click(here.getByRole("button", { name: "Remove Work" }));
    expect(computer.keys.save).toHaveBeenCalledTimes(2);
    await user.click(here.getByRole("button", { name: "Forget “Work”" }));
    await waitFor(() => expect(computer.keys.save).toHaveBeenLastCalledWith([home], undefined));
  });

  it("says so when they can't be read, or a change doesn't save", async () => {
    const { computer, user } = openKeys([work]);
    const here = within(await screen.findByRole("group", { name: "API keys" }));

    computer.keys.save.mockRejectedValue(new Error("denied"));
    await user.click(await here.findByRole("button", { name: "Remove Work" }));
    await user.click(here.getByRole("button", { name: "Forget “Work”" }));
    expect(await here.findByRole("alert")).toHaveTextContent("That didn't save. Try again.");
    expect(here.getByText("Work")).toBeInTheDocument();
  });

  it("runs a task with the first key that has some of its quota left", async () => {
    const { computer, cribs, change, user } = openKeys([work, home], [paid(work, 20)]);
    const { home: critter } = await checkoutCritter("machine-a", burrow);

    await user.click(await screen.findByRole("button", { name: "Add a checkout…" }));
    await waitFor(() => expect(desktopRunner(cribs, critter)).toBeDefined());
    change(
      holding(cribs, critter, () => ({
        tasks: [
          {
            id: "task-1",
            critterId: critter,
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
      expect(computer.runAgent).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ key: home }),
      ),
    );
  });
});
