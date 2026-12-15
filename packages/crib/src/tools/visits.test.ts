// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { StandingPiece } from "../firestore";
import { boardsInMemory, connectAgent, sheetsInMemory } from "./agentClient.test-utils";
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

/** The crib's tools, as an agent reaches them, keeping every piece they say they visit. */
const connect = async () => {
  const visits: string[] = [];
  let made = 0;
  const { call } = await connectAgent(
    createCribTools({
      cribId: "crib-1",
      critterId: "pip",
      uid: "uid-1",
      store: { read: vi.fn(async () => ({ furniture, hooks: [] })), setHook: vi.fn() },
      keepsakes: { read: vi.fn(async () => []), leave: vi.fn(), taskInHand: vi.fn() },
      boards: boardsInMemory(),
      sheets: sheetsInMemory(),
      household: { read: vi.fn() },
      tasks: { queue: vi.fn() },
      newId: () => `id-${(made += 1)}`,
      visit: (furnitureId) => visits.push(furnitureId),
    }),
  );

  return { call, visits };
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

    expect(visits).toEqual(["cal"]);
  });

  it("visit the board they read or change, even when it's left unnamed", async () => {
    const { call, visits } = await connect();

    await call("read_board");
    await call("add_card", { title: "Ship the bridge" });

    expect(visits).toEqual(["kanban", "kanban"]);
  });

  it("visit the cabinet a note is filed in or read from, but not several at once", async () => {
    const { call, visits } = await connect();

    await call("write_note", { furniture_id: "cabinet-2", title: "Releasing", text: "Tag it." });
    await call("read_note", { note_id: "id-1" });
    await call("list_notes");
    await call("list_notes", { furniture_id: "cabinet-1" });

    expect(visits).toEqual(["cabinet-2", "cabinet-2", "cabinet-1"]);
  });

  it("visit the whiteboard a diagram is drawn on", async () => {
    const { call, visits } = await connect();

    await call("draw_diagram", { title: "Flow", mermaid: "flowchart LR\n  A --> B" });

    expect(visits).toEqual(["whiteboard"]);
  });

  it("visit nothing when a tool fails or isn't at a piece", async () => {
    const { call, visits } = await connect();

    await call("list_furniture");
    await call("list_keepsakes");
    await call("write_note", { title: "Which cabinet?", text: "Two stand in the crib." });
    await call("set_hook", { furniture_id: "cal", hook: "nope", value: "x", wiring: "y" });

    expect(visits).toEqual([]);
  });
});
