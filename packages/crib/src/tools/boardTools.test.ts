// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { StandingPiece } from "../firestore";
import {
  boardsInMemory,
  connectAgent,
  hiresInMemory,
  memoriesInMemory,
  sheetsInMemory,
  taskWritesSeen,
} from "./agentClient.test-utils";
import { createCribTools } from "./cribTools";

const piece = (id: string, kind: StandingPiece["kind"]): StandingPiece => ({
  id,
  kind,
  at: { x: 0, z: 4 },
  rotation: 0,
});

/** The crib's tools on a crib holding `furniture`, with its boards kept in memory. */
const connect = async (furniture: readonly StandingPiece[]) => {
  const boards = boardsInMemory();
  let made = 0;
  const { call } = await connectAgent(
    createCribTools({
      cribId: "crib-1",
      critterId: "pip",
      uid: "uid-1",
      store: { read: vi.fn(async () => ({ furniture, hooks: [] })), setHook: vi.fn() },
      keepsakes: { read: vi.fn(), leave: vi.fn(), taskInHand: vi.fn() },
      boards,
      sheets: sheetsInMemory(),
      memories: memoriesInMemory(),
      household: { read: vi.fn() },
      hires: hiresInMemory(),
      tasks: taskWritesSeen(),
      newId: () => `c${(made += 1)}`,
    }),
  );
  const read = async (args: Record<string, unknown> = {}) =>
    JSON.parse((await call("read_board", args)).content[0].text);

  return { call, read, boards };
};

describe("the board tools", () => {
  it("reads the crib's only board, laid out by default, and lists it as keeping cards", async () => {
    const { call, read } = await connect([piece("kanban", "kanban-board"), piece("rug", "rug")]);
    const listed = JSON.parse((await call("list_furniture")).content[0].text);

    expect(listed[0]).toMatchObject({ id: "kanban", keeps: "board" });
    expect(await read()).toEqual({
      furniture_id: "kanban",
      columns: ["To do", "Doing", "Done"],
      lanes: [],
      kept_in: null,
      cards: [],
    });
  });

  it("adds cards to the bottom of a column, and moves them as the work goes", async () => {
    const { call, read } = await connect([piece("kanban", "kanban-board")]);

    await call("add_card", { title: "Wire up the calendar" });
    await call("add_card", { title: "Fix the flaky test", note: "CI only", take: true });
    expect(
      (await call("update_card", { card_id: "c1", column: "Doing", taken_by: "me" })).content[0]
        .text,
    ).toBe("Card c1 is in Doing.");

    expect((await read()).cards).toEqual([
      {
        id: "c2",
        title: "Fix the flaky test",
        note: "CI only",
        column: "To do",
        lane: null,
        taken_by: "you",
      },
      {
        id: "c1",
        title: "Wire up the calendar",
        note: "",
        column: "Doing",
        lane: null,
        taken_by: "you",
      },
    ]);

    await call("remove_card", { card_id: "c2" });

    expect((await read()).cards.map(({ id }: { id: string }) => id)).toEqual(["c1"]);
  });

  it("lays out columns and swim lanes, keeping every card somewhere to be", async () => {
    const { call, read } = await connect([piece("kanban", "kanban-board")]);

    await call("add_card", { title: "Ship it", column: "Doing" });
    await call("set_board", {
      furniture_id: "kanban",
      columns: ["Doing", "Done"],
      lanes: ["Web", "CLI"],
    });
    await call("add_card", { title: "Ship the CLI", lane: "CLI" });

    expect(await read()).toMatchObject({
      columns: ["Doing", "Done"],
      lanes: ["Web", "CLI"],
      cards: [
        { id: "c1", column: "Doing", lane: "Web" },
        { id: "c2", column: "Doing", lane: "CLI" },
      ],
    });

    const stranding = await call("set_board", { furniture_id: "kanban", columns: ["Done"] });

    expect(stranding).toMatchObject({ isError: true });
    expect(stranding.content[0].text).toBe(
      "Move these cards first, or they'd have nowhere to be: c1, c2.",
    );
  });

  it("turns a wrong request back with a reason the agent can act on", async () => {
    const none = await connect([piece("rug", "rug")]);

    expect((await none.call("read_board")).content[0].text).toBe(
      "No kanban board stands in the crib: the household buys one in the meadow, in Buy mode.",
    );

    const two = await connect([piece("a", "kanban-board"), piece("b", "kanban-board")]);

    expect((await two.call("add_card", { title: "Ship it" })).content[0].text).toBe(
      "Name which board with furniture_id: a, b.",
    );
    expect(
      (await two.call("add_card", { furniture_id: "a", title: "Ship it", column: "Someday" }))
        .content[0].text,
    ).toBe('The board has no "Someday" column. Its columns are To do, Doing, Done.');
    expect(
      (await two.call("add_card", { furniture_id: "a", title: "Ship it", lane: "Web" })).content[0]
        .text,
    ).toBe("The board has no swim lanes.");
    expect((await two.call("set_board", { furniture_id: "a", columns: [] })).content[0].text).toBe(
      "A board needs at least one column.",
    );
    expect((await two.call("update_card", { card_id: "nope" })).content[0].text).toBe(
      "No card has the id nope: read_board lists each card's id.",
    );
    expect(two.boards.held.cards).toEqual([]);
  });

  it("copies a board from where it's kept, and turns changes here back until it's kept here", async () => {
    const { call, read } = await connect([piece("kanban", "kanban-board")]);

    await call("add_card", { title: "Made here, gone once copied" });

    const copied = await call("copy_board", {
      where: "https://www.notion.so/team/Roadmap-1234",
      wiring: "Notion: the Roadmap database, grouped by Status",
      every_minutes: 60,
      columns: ["Not started", "In progress", "Done"],
      cards: [
        { title: "Ship the shop", column: "In progress", yours: true },
        { title: "Plan the garden", column: "Not started", note: "After the shop" },
        { title: "Draw the whiteboard", column: "Not started" },
      ],
    });

    expect(copied.content[0].text).toBe(
      "Copied 3 cards from https://www.notion.so/team/Roadmap-1234.",
    );
    expect(await read()).toMatchObject({
      columns: ["Not started", "In progress", "Done"],
      kept_in: {
        where: "https://www.notion.so/team/Roadmap-1234",
        every_minutes: 60,
        copied_by: "you",
      },
      cards: [
        { title: "Plan the garden", column: "Not started", note: "After the shop" },
        { title: "Draw the whiteboard", column: "Not started" },
        { title: "Ship the shop", column: "In progress", taken_by: "you" },
      ],
    });

    const refused = await call("add_card", { title: "Sneak one in" });

    expect(refused).toMatchObject({ isError: true });
    expect(refused.content[0].text).toBe(
      "This board is kept in https://www.notion.so/team/Roadmap-1234: change it there, then copy it here with copy_board.",
    );

    await call("keep_board_here", {});
    await call("add_card", { title: "Made here again" });

    expect((await read()).kept_in).toBeNull();
    expect((await read()).cards).toHaveLength(4);
  });

  it("turns a copy back that couldn't be opened, kept up or laid out, copying nothing", async () => {
    const { call, boards } = await connect([piece("kanban", "kanban-board")]);
    const copy = {
      where: "https://www.notion.so/Roadmap",
      wiring: "Notion",
      columns: ["To do"],
      cards: [{ title: "Ship it", column: "To do" }],
    };
    const refusal = async (args: Record<string, unknown>) =>
      (await call("copy_board", { ...copy, ...args })).content[0].text;

    expect(await refusal({ where: "javascript:alert(1)" })).toBe(
      "Say where the board is kept as its web address, starting http:// or https://.",
    );
    expect(await refusal({ every_minutes: 5 })).toBe("every_minutes is 0, or from 60 to 10080.");
    expect(await refusal({ cards: [{ title: "Ship it", column: "Someday" }] })).toBe(
      'Card 1: The board has no "Someday" column. Its columns are To do.',
    );
    expect(await refusal({ cards: Array.from({ length: 101 }, () => copy.cards[0]) })).toBe(
      "A board holds at most 100 cards.",
    );
    expect((await call("keep_board_here", {})).content[0].text).toBe(
      "The board is kept here already.",
    );
    expect(boards.held).toEqual({ layouts: [], cards: [] });
  });
});
