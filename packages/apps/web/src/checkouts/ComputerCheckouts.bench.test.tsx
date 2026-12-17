import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { checkoutCritter, furnitureSpecs, lookAgainTitle, type StoredChat } from "@cribbit/crib";
import { knownAgents } from "@cribbit/crib/agents";

import { pip } from "../account/fakeAccounts.test-utils";
import {
  burrow,
  chatFolder,
  desktopRunner,
  fakeComputer,
  giveBack,
  holding,
  renderCheckouts,
} from "./ComputerCheckouts.test-utils";

/** Adds the burrow checkout, run with Codex, and says which critter lives in it. */
const addBurrow = async ({ cribs, user }: ReturnType<typeof renderCheckouts>) => {
  const { home } = await checkoutCritter("machine-a", burrow);

  await user.click(screen.getByRole("button", { name: "Codex" }));
  await user.click(screen.getByRole("button", { name: "Add a checkout…" }));
  await waitFor(() => expect(desktopRunner(cribs, home)).toBeDefined());

  return home;
};

afterEach(() => {
  window.localStorage.clear();
  giveBack.mockClear();
});

describe("ComputerCheckouts, beyond its tasks", () => {
  it("has its agent say its critter's line in a chat on the bench, with nothing in reach", async () => {
    const computer = fakeComputer();
    const view = renderCheckouts(computer);
    let tell: (chats: readonly StoredChat[]) => void = () => {};

    computer.runAgent.mockResolvedValue({ ok: true, summary: "", said: "Morning, Pip!" });
    view.cribs.chats.watch.mockImplementation((_cribId, onChange) => {
      tell = onChange;
      return () => {};
    });
    // Each line said joins the chat, as the crib hears it.
    view.cribs.chats.say.mockImplementation(async (_cribId, chat, line) =>
      tell([{ ...chat, lines: [...chat.lines, line] }]),
    );

    const home = await addBurrow(view);
    const neighbour = holding(view.cribs, home).critters[0];

    view.change(holding(view.cribs, home));
    // A neighbour started a chat with the checkout's critter, and it's its turn.
    act(() =>
      tell([
        {
          id: "chat-1",
          critters: [neighbour.id, home],
          lines: ["Morning, burrow!"],
          over: false,
          updatedAtMs: Date.now(),
        },
      ]),
    );

    await waitFor(() =>
      expect(view.cribs.chats.say).toHaveBeenCalledWith(
        "crib-1",
        expect.objectContaining({ id: "chat-1" }),
        "Morning, Pip!",
      ),
    );
    expect(computer.runAgent).toHaveBeenCalledWith(
      knownAgents.find(({ id }) => id === "codex")?.launch,
      expect.objectContaining({ cwd: chatFolder, mcpServers: [] }),
    );
    expect(await screen.findByText(`Said to ${neighbour.name}: Morning, Pip!`)).toBeInTheDocument();
  });

  it("asks its agent to look a hook up again once its time comes round", async () => {
    const view = renderCheckouts();
    const home = await addBurrow(view);

    view.change(
      holding(view.cribs, home, () => ({
        furniture: [{ id: "cal-1", kind: "calendar", at: { x: 0, z: 4 }, rotation: 0 }],
        // Wired up by the checkout's critter a day ago, to be looked up hourly.
        hooks: [
          {
            furnitureId: "cal-1",
            hook: "today",
            value: "Stand-up at 10",
            wiring: "Google Calendar",
            everyMinutes: 60,
            critterId: home,
            setAtMs: Date.now() - 24 * 60 * 60_000,
          },
        ],
      })),
    );

    await waitFor(() =>
      expect(view.cribs.queue).toHaveBeenCalledWith(
        "crib-1",
        expect.objectContaining({
          critterId: home,
          title: lookAgainTitle("calendar", furnitureSpecs.calendar.hooks[0], "cal-1"),
          createdBy: pip.uid,
        }),
      ),
    );
  });
});
