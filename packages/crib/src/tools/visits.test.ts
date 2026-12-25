// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { StandingPiece } from "../firestore";
import {
  boardsInMemory,
  connectAgent,
  errandsAtOnce,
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

const furniture = [
  piece("cal", "calendar"),
  piece("kanban", "kanban-board"),
  piece("cabinet-1", "filing-cabinet"),
  piece("cabinet-2", "filing-cabinet"),
  piece("whiteboard", "whiteboard"),
];

/** The crib's tools, as an agent reaches them, keeping everywhere they send the critter. */
const connect = async () => {
  const { errands, went, problems } = errandsAtOnce();
  const setHook = vi.fn(async () => {
    // Whatever a tool does, the critter is there by the time it's done.
    expect(went).toHaveLength(1);
  });
  let made = 0;
  const { call } = await connectAgent(
    createCribTools({
      cribId: "crib-1",
      critterId: "pip",
      uid: "uid-1",
      store: { read: vi.fn(async () => ({ furniture, hooks: [] })), setHook },
      keepsakes: {
        read: vi.fn(async () => []),
        leave: vi.fn(),
        taskInHand: vi.fn(async () => ({ id: "t1", title: "Plan" })),
      },
      boards: boardsInMemory(),
      sheets: sheetsInMemory(),
      memories: memoriesInMemory(),
      household: {
        read: vi.fn(async () => ({
          critters: [
            { id: "fern", name: "Fern", species: "frog", home: "burrow", status: "complete" },
          ] as const,
          tasks: [],
          runners: [],
          holders: new Map(),
          briefs: [],
          hires: [],
        })),
      },
      hires: hiresInMemory(),
      tasks: taskWritesSeen(),
      newId: () => `id-${(made += 1)}`,
      errands,
    }),
  );

  const visits = () =>
    went.map(({ to }) => ("yard" in to ? to.yard : "furnitureId" in to ? to.furnitureId : to));

  return { call, went, visits, problems };
};

describe("the crib's tools' visits", () => {
  it("visit the piece a hook is shown on", async () => {
    const { call, visits } = await connect();

    await call("set_hook", {
      furniture_id: "cal",
      hook: "today",
      value: "Team lunch",
      wiring: "Google Calendar",
    });

    expect(visits()).toEqual(["cal"]);
  });

  it("visit the board they read or change, even when it's left unnamed", async () => {
    const { call, visits } = await connect();

    await call("read_board");
    await call("add_card", { title: "Ship the bridge" });

    expect(visits()).toEqual(["kanban", "kanban"]);
  });

  it("visit the cabinet a note is filed in or read from, but not several at once", async () => {
    const { call, visits } = await connect();

    await call("write_note", { furniture_id: "cabinet-2", title: "Releasing", text: "Tag it." });
    await call("read_note", { note_id: "id-1" });
    await call("list_notes");
    await call("list_notes", { furniture_id: "cabinet-1" });

    expect(visits()).toEqual(["cabinet-2", "cabinet-2", "cabinet-1"]);
  });

  it("leave the critter at its desk to remember something", async () => {
    const { call, visits } = await connect();

    await call("write_memory", { text: "Tag, then push." });
    await call("read_memory");

    expect(visits()).toEqual([]);
  });

  it("visit the whiteboard a diagram is drawn on", async () => {
    const { call, visits } = await connect();

    await call("draw_diagram", { title: "Flow", mermaid: "flowchart LR\n  A --> B" });

    expect(visits()).toEqual(["whiteboard"]);
  });

  it("take the critter to the task board to hand out work, and the out-tray to leave a keepsake", async () => {
    const { call, went } = await connect();

    await call("queue_task", { critter_id: "fern", title: "Book the train" });
    await call("leave_keepsake", { title: "The itinerary", where: "https://example.com/trip" });

    expect(went).toEqual([
      { tool: "Give a critter a task", to: { yard: "task-board" } },
      { tool: "Leave a keepsake of your work", to: { yard: "out-tray" } },
    ]);
  });

  it("have the critter say what went wrong with one that fails", async () => {
    const { call, problems } = await connect();

    await call("read_note", { note_id: "gone" });

    expect(problems).toEqual(["No note has the id gone: list_notes lists each note's id."]);
  });

  it("visit nothing when a tool fails or isn't at a piece", async () => {
    const { call, visits } = await connect();

    await call("list_furniture");
    await call("list_keepsakes");
    await call("write_note", { title: "Which cabinet?", text: "Two stand in the crib." });
    await call("set_hook", { furniture_id: "cal", hook: "nope", value: "x", wiring: "y" });

    expect(visits()).toEqual([]);
  });
});
