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

/** The crib's tools on a crib holding `furniture`, with its notes kept in memory. */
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
      newId: () => `n${(made += 1)}`,
    }),
  );
  const text = async (name: string, args: Record<string, unknown> = {}) =>
    (await call(name, args)).content[0].text;

  return { call, text, sheets };
};

describe("the note tools", () => {
  it("files notes in the crib's only cabinet, lists them and reads one whole", async () => {
    const { text } = await connect([piece("cabinet", "filing-cabinet")]);

    expect(
      JSON.parse(
        await text("write_note", { title: "Releasing", text: "Tag it, then let CI publish." }),
      ),
    ).toEqual({ note_id: "n1", furniture_id: "cabinet" });
    await text("write_note", { title: "Onboarding", text: "Run npm install." });
    await text("write_note", { note_id: "n1", title: "Releasing", text: "Tag it." });

    expect(JSON.parse(await text("list_notes"))).toEqual([
      {
        note_id: "n2",
        furniture_id: "cabinet",
        title: "Onboarding",
        characters: 16,
        kept_in: null,
      },
      { note_id: "n1", furniture_id: "cabinet", title: "Releasing", characters: 7, kept_in: null },
    ]);
    expect(JSON.parse(await text("read_note", { note_id: "n1" }))).toEqual({
      note_id: "n1",
      title: "Releasing",
      text: "Tag it.",
      kept_in: null,
    });

    expect(await text("remove_note", { note_id: "n2" })).toBe('Took "Onboarding" away.');
    expect(JSON.parse(await text("list_notes"))).toHaveLength(1);
  });

  it("copies a page from where it's kept, turns rewrites here back, and keeps it here again", async () => {
    const { call, text } = await connect([piece("cabinet", "filing-cabinet")]);
    const page = {
      title: "Roadmap",
      text: "Ship the shop.",
      where: "https://www.notion.so/team/Roadmap-1234",
      wiring: "Notion: the Roadmap page",
      every_minutes: 120,
    };

    await text("copy_note", page);

    expect(JSON.parse(await text("read_note", { note_id: "n1" }))).toMatchObject({
      kept_in: { where: page.where, every_minutes: 120, copied_by: "you" },
    });

    const refused = await call("write_note", { note_id: "n1", title: "Roadmap", text: "Mine now" });

    expect(refused).toMatchObject({ isError: true });
    expect(refused.content[0].text).toBe(
      "This note is kept in https://www.notion.so/team/Roadmap-1234: change it there, then copy it here with copy_note.",
    );

    await text("copy_note", { ...page, note_id: "n1", text: "Ship the shop, then the garden." });
    expect(await text("keep_note_here", { note_id: "n1" })).toBe(
      "The note is kept here now, no longer copied.",
    );
    await text("write_note", { note_id: "n1", title: "Roadmap", text: "Ours now" });

    expect(JSON.parse(await text("read_note", { note_id: "n1" }))).toEqual({
      note_id: "n1",
      title: "Roadmap",
      text: "Ours now",
      kept_in: null,
    });
  });

  it("says why a note can't be filed, filing nothing", async () => {
    const none = await connect([]);

    expect(await none.text("write_note", { title: "Hi", text: "" })).toBe(
      "No filing cabinet stands in the crib: the household buys one in the meadow, in Buy mode.",
    );

    const { text, sheets } = await connect([
      piece("a", "filing-cabinet"),
      piece("b", "filing-cabinet"),
    ]);

    expect(await text("write_note", { title: "Hi", text: "" })).toBe(
      "Name which filing cabinet with furniture_id: a, b.",
    );
    expect(await text("write_note", { furniture_id: "a", title: " ", text: "" })).toBe(
      "Give it a title of 1 to 200 characters.",
    );
    expect(
      await text("copy_note", { title: "Hi", text: "", where: "javascript:alert(1)", wiring: "x" }),
    ).toBe("Say where the note is kept as its web address, starting http:// or https://.");
    expect(await text("read_note", { note_id: "nope" })).toBe(
      "No note has the id nope: list_notes lists each note's id.",
    );
    expect(sheets.held.sheets).toEqual([]);
  });
});
