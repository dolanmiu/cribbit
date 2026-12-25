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

/** The crib's tools on a crib holding `furniture`, with its sheets kept in memory. */
const connect = async (furniture: readonly StandingPiece[]) => {
  const sheets = sheetsInMemory();
  let made = 0;
  const { call } = await connectAgent(
    createCribTools({
      cribId: "crib-1",
      critterId: "pip",
      uid: "uid-1",
      store: { read: vi.fn(async () => ({ furniture, hooks: [] })), setHook: vi.fn() },
      keepsakes: { read: vi.fn(), leave: vi.fn(), taskInHand: vi.fn() },
      boards: boardsInMemory(),
      sheets,
      memories: memoriesInMemory(),
      household: { read: vi.fn() },
      hires: hiresInMemory(),
      tasks: taskWritesSeen(),
      newId: () => `d${(made += 1)}`,
    }),
  );
  const text = async (name: string, args: Record<string, unknown> = {}) =>
    (await call(name, args)).content[0].text;

  return { text, sheets };
};

const flow = "flowchart LR\n  Web --> Firestore\n  CLI --> Firestore";

describe("the whiteboard tools", () => {
  it("draws diagrams on the crib's only whiteboard, redraws and erases them", async () => {
    const { text } = await connect([
      piece("board", "whiteboard"),
      piece("cabinet", "filing-cabinet"),
    ]);

    expect(JSON.parse(await text("draw_diagram", { title: "How it fits", mermaid: flow }))).toEqual(
      {
        diagram_id: "d1",
        furniture_id: "board",
      },
    );
    await text("draw_diagram", { title: "Release", mermaid: "sequenceDiagram\n  A->>B: tag" });
    await text("draw_diagram", { diagram_id: "d1", title: "How it all fits", mermaid: flow });

    expect(JSON.parse(await text("read_whiteboard"))).toEqual({
      furniture_id: "board",
      diagrams: [
        { diagram_id: "d1", title: "How it all fits", mermaid: flow, drawn_by: "you" },
        {
          diagram_id: "d2",
          title: "Release",
          mermaid: "sequenceDiagram\n  A->>B: tag",
          drawn_by: "you",
        },
      ],
    });
    expect(JSON.parse(await text("list_notes"))).toEqual([]);

    expect(await text("erase_diagram", { diagram_id: "d2" })).toBe('Erased "Release".');
    expect(JSON.parse(await text("read_whiteboard")).diagrams).toHaveLength(1);
  });

  it("says why a diagram can't be drawn, drawing nothing", async () => {
    const none = await connect([piece("cabinet", "filing-cabinet")]);

    expect(await none.text("draw_diagram", { title: "Flow", mermaid: flow })).toBe(
      "No whiteboard stands in the crib: the household buys one in the meadow, in Buy mode.",
    );

    const { text, sheets } = await connect([piece("board", "whiteboard")]);

    expect(await text("draw_diagram", { title: "Flow", mermaid: "flow LR\n A --> B" })).toBe(
      'Start the diagram with its kind, such as flowchart, sequenceDiagram or erDiagram, not "flow".',
    );
    expect(await text("erase_diagram", { diagram_id: "nope" })).toBe(
      "No diagram has the id nope: read_whiteboard lists each diagram's id.",
    );
    expect(sheets.held.sheets).toEqual([]);
  });
});
