import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  checkoutCritter,
  furnitureSpecs,
  lookAgainTitle,
  type StoredChat,
  type StoredConsult,
  type StoredSchedule,
} from "@punktown/crib";
import { knownAgents } from "@punktown/crib/agents";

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

/** Has everything following the crib's chats hear of those it's told of, which this returns. */
const hearChats = ({ cribs }: ReturnType<typeof renderCheckouts>) => {
  const hearing: ((chats: readonly StoredChat[]) => void)[] = [];

  cribs.chats.watch.mockImplementation((_cribId, onChange) => {
    hearing.push(onChange);
    return () => {};
  });

  return (chats: readonly StoredChat[]): void => hearing.forEach((hear) => hear(chats));
};

afterEach(() => {
  window.localStorage.clear();
  giveBack.mockClear();
});

describe("ComputerCheckouts, beyond its tasks", () => {
  it("has its agent say its critter's line in a chat on the bench, with nothing in reach", async () => {
    const computer = fakeComputer();
    const view = renderCheckouts(computer);

    computer.runAgent.mockResolvedValue({ ok: true, summary: "", said: "Morning, Pip!" });
    const tell = hearChats(view);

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

  it("has its critter end a chat rather than answer, once chats are turned off here", async () => {
    const computer = fakeComputer();
    const view = renderCheckouts(computer);

    const tell = hearChats(view);

    const home = await addBurrow(view);
    const neighbour = holding(view.cribs, home).critters[0];

    await view.user.click(
      screen.getByRole("checkbox", { name: "Chat on the bench on their breaks" }),
    );
    view.change(holding(view.cribs, home));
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

    await waitFor(() => expect(view.cribs.chats.end).toHaveBeenCalledWith("crib-1", "chat-1"));
    expect(computer.runAgent).not.toHaveBeenCalled();
    // Remembered for next time the app opens.
    expect(JSON.parse(window.localStorage.getItem("punktown:beyondTasks") ?? "")).toEqual({
      chats: false,
      refresh: true,
    });
  });

  it("has its agent answer a critter that comes to ask its own something", async () => {
    const computer = fakeComputer();
    const view = renderCheckouts(computer);
    let tell: (consults: readonly StoredConsult[]) => void = () => {};

    computer.runAgent.mockResolvedValue({ ok: true, summary: "", said: "In March." });
    view.cribs.consults.watch.mockImplementation((_cribId, onChange) => {
      tell = onChange;
      return () => {};
    });

    const home = await addBurrow(view);
    const neighbour = holding(view.cribs, home).critters[0];

    view.change(holding(view.cribs, home));
    act(() =>
      tell([
        {
          askId: "ask-1",
          from: neighbour.id,
          to: home,
          question: "When is the boiler due?",
          answer: null,
          over: false,
          askedAtMs: Date.now(),
          updatedAtMs: Date.now(),
        },
      ]),
    );

    await waitFor(() =>
      expect(view.cribs.consults.answer).toHaveBeenCalledWith("crib-1", neighbour.id, "In March."),
    );
    expect(computer.runAgent).toHaveBeenCalledWith(
      knownAgents.find(({ id }) => id === "codex")?.launch,
      expect.objectContaining({ cwd: chatFolder, mcpServers: [] }),
    );
    expect(await screen.findByText(`Told ${neighbour.name}: In March.`)).toBeInTheDocument();
  });

  it("queues its critter's work as its schedule says, whoever has the meadow open", async () => {
    const view = renderCheckouts();
    let tell: (schedules: readonly StoredSchedule[]) => void = () => {};

    view.cribs.schedules.watch.mockImplementation((_cribId, onChange) => {
      tell = onChange;
      return () => {};
    });

    const home = await addBurrow(view);
    const schedule: StoredSchedule = {
      critterId: home,
      shifts: [
        {
          id: "shift-1",
          days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
          times: [0],
          task: "Say what's on today",
          // Last seen to two days ago, before this computer was turned off.
          startedAtMs: Date.now() - 48 * 60 * 60_000,
        },
      ],
      ask: null,
      timeZone: "UTC",
      writtenBy: pip.uid,
    };

    view.change(holding(view.cribs, home));
    act(() => tell([{ ...schedule, writtenBy: "someone-else" }]));
    expect(view.cribs.schedules.start).not.toHaveBeenCalled();

    act(() => tell([schedule]));
    await waitFor(() =>
      expect(view.cribs.schedules.start).toHaveBeenCalledWith(
        "crib-1",
        pip.uid,
        expect.objectContaining({ shiftId: "shift-1" }),
        expect.objectContaining({ critterId: home, title: "Say what's on today" }),
      ),
    );
    expect(await screen.findByText("Time for its shift: Say what's on today")).toBeInTheDocument();
  });

  it("follows how much of its own time its critter may decide on", async () => {
    const view = renderCheckouts();

    await addBurrow(view);
    await waitFor(() =>
      expect(view.cribs.freeWills.watch).toHaveBeenCalledWith(
        "crib-1",
        expect.any(Function),
        expect.any(Function),
      ),
    );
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

  it("leaves a hook be while refreshes are turned off here, and looks it up once they're back on", async () => {
    window.localStorage.setItem("punktown:beyondTasks", JSON.stringify({ refresh: false }));
    const view = renderCheckouts();
    const home = await addBurrow(view);
    const refreshes = screen.getByRole("checkbox", {
      name: "Look hooks, boards and notes up again when they come due",
    });
    const dueHook = holding(view.cribs, home, () => ({
      furniture: [{ id: "cal-1", kind: "calendar", at: { x: 0, z: 4 }, rotation: 0 }],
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
    }));

    expect(refreshes).not.toBeChecked();
    view.change(dueHook);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(view.cribs.queue).not.toHaveBeenCalled();

    await view.user.click(refreshes);
    view.change({ ...dueHook });

    await waitFor(() =>
      expect(view.cribs.queue).toHaveBeenCalledWith(
        "crib-1",
        expect.objectContaining({ critterId: home, createdBy: pip.uid }),
      ),
    );
  });
});
