// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { StandingPiece } from "@cribbit/crib/firestore";

import { boardsInMemory, connectAgent } from "./agentClient.test-utils";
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
      "No kanban board stands in the crib: the household buys one in the meadow's shop.",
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
});
