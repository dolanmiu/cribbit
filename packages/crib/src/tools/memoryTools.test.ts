// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { sheetSettings } from "@cribbit/models";

import type { StandingPiece } from "../firestore";
import {
  boardsInMemory,
  connectAgent,
  errandsAtOnce,
  sheetsInMemory,
} from "./agentClient.test-utils";
import { createCribTools } from "./cribTools";

const piece = (id: string, kind: StandingPiece["kind"]): StandingPiece => ({
  id,
  kind,
  at: { x: 0, z: 4 },
  rotation: 0,
});

const cabinet = piece("cabinet", "filing-cabinet");

/** The crib's tools for `critterId`'s agent, on a crib holding `furniture`, with notes in `sheets`. */
const connect = async (
  furniture: readonly StandingPiece[],
  { critterId = "pip", sheets = sheetsInMemory() } = {},
) => {
  const { errands, went } = errandsAtOnce();
  const { call } = await connectAgent(
    createCribTools({
      cribId: "crib-1",
      critterId,
      uid: "uid-1",
      store: { read: vi.fn(async () => ({ furniture, hooks: [] })), setHook: vi.fn() },
      keepsakes: { read: vi.fn(), leave: vi.fn(), taskInHand: vi.fn() },
      boards: boardsInMemory(),
      sheets,
      household: {
        read: vi.fn(async () => ({
          critters: [
            { id: "pip", name: "Pip", species: "frog", home: null, status: "complete" },
          ] as const,
          tasks: [],
          runners: [],
          holders: new Map(),
          briefs: [],
        })),
      },
      tasks: { queue: vi.fn() },
      newId: () => "n1",
      errands,
    }),
  );
  const text = async (name: string, args: Record<string, unknown> = {}) =>
    (await call(name, args)).content[0].text;

  return { call, text, sheets, went };
};

describe("the memory tools", () => {
  it("keep a critter's memory in the crib's filing cabinet, named for it, for its next agent", async () => {
    const { text, sheets, went } = await connect([cabinet]);

    expect(await text("read_memory")).toBe(
      "You don't remember anything yet: keep what a later task would want to know with write_memory.",
    );
    expect(await text("write_memory", { text: "Run the tests with npm test." })).toBe(
      "Kept it in mind.",
    );
    expect(await text("write_memory", { text: "Run the tests with npm test -- --run." })).toBe(
      "Kept it in mind.",
    );

    expect(sheets.held.sheets).toEqual([
      {
        id: "memory-pip",
        furnitureId: "cabinet",
        title: "Pip's memory",
        text: "Run the tests with npm test -- --run.",
        keptIn: null,
        critterId: "pip",
        writtenAtMs: 1,
      },
    ]);
    expect(await text("read_memory")).toBe("Run the tests with npm test -- --run.");
    expect(went).toHaveLength(3);
    expect(went.at(-1)).toEqual({
      tool: "Read what you remember",
      to: { furnitureId: "cabinet" },
    });
  });

  it("keep each critter's memory apart, under the title it was filed with", async () => {
    const sheets = sheetsInMemory();
    const pip = await connect([cabinet], { sheets });
    const fern = await connect([cabinet], { critterId: "fern", sheets });

    await pip.text("write_memory", { text: "The clock test needs a fixed clock." });
    await sheets.write("crib-1", "uid-1", { ...sheets.held.sheets[0], title: "What Pip knows" });
    await pip.text("write_memory", { text: "The clock test needs a fixed clock, and UTC." });

    expect(await fern.text("read_memory")).toMatch(/^You don't remember anything yet/);
    await fern.text("write_memory", { text: "The docs build with npm run build." });

    expect(sheets.held.sheets.map(({ id, title }) => [id, title])).toEqual([
      ["memory-pip", "What Pip knows"],
      ["memory-fern", "A critter's memory"],
    ]);
    expect(await pip.text("read_memory")).toBe("The clock test needs a fixed clock, and UTC.");
  });

  it("file it again in a cabinet still standing, once its own has gone", async () => {
    const sheets = sheetsInMemory();
    const { text } = await connect([piece("old", "filing-cabinet")], { sheets });

    await text("write_memory", { text: "Releases are tagged." });

    const later = await connect([piece("full", "filing-cabinet"), cabinet], { sheets });
    const remove = vi.spyOn(sheets, "remove");

    await Promise.all(
      Array.from({ length: sheetSettings.mostPerPiece }, (_, at) =>
        sheets.write("crib-1", "uid-1", {
          id: `note-${at}`,
          furnitureId: "full",
          title: `Note ${at}`,
          text: "",
          keptIn: null,
          critterId: "pip",
        }),
      ),
    );

    expect(await later.text("read_memory")).toMatch(/^You don't remember anything yet/);
    expect(await later.text("write_memory", { text: "Releases are tagged." })).toBe(
      "Kept it in mind.",
    );
    expect(remove).toHaveBeenCalledWith("crib-1", "memory-pip");
    expect(sheets.held.sheets.find(({ id }) => id === "memory-pip")?.furnitureId).toBe("cabinet");
  });

  it("say why a memory can't be kept, where no cabinet stands or every one is full", async () => {
    const bare = await connect([piece("rug", "rug")]);
    const sheets = sheetsInMemory();
    const full = await connect([cabinet], { sheets });

    await Promise.all(
      Array.from({ length: sheetSettings.mostPerPiece }, (_, at) =>
        sheets.write("crib-1", "uid-1", {
          id: `note-${at}`,
          furnitureId: "cabinet",
          title: `Note ${at}`,
          text: "",
          keptIn: null,
          critterId: "pip",
        }),
      ),
    );

    const nowhere = await bare.call("write_memory", { text: "Anything." });
    const noRoom = await full.call("write_memory", { text: "Anything." });

    expect(nowhere.isError).toBe(true);
    expect(nowhere.content[0].text).toMatch(/^No filing cabinet stands in the crib/);
    expect(noRoom.isError).toBe(true);
    expect(noRoom.content[0].text).toBe(
      `Every filing cabinet is full at ${sheetSettings.mostPerPiece} notes: take one away first.`,
    );
    expect(
      await (
        await connect([cabinet])
      ).text("write_memory", {
        text: "x".repeat(sheetSettings.textLength + 1),
      }),
    ).toBe(`A sheet holds at most ${sheetSettings.textLength} characters: split it in two.`);
  });
});
