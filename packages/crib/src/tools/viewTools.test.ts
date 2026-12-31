// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { ReadSources } from "../views/sourceTrouble";
import type { NewView, StoredView, StoredViewReading } from "../views/storedView";
import { exampleView } from "../views/viewGuide";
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

const furniture = [
  { id: "calendar-1", kind: "calendar", at: { x: 0, z: 0 }, rotation: 0 },
  { id: "sofa-1", kind: "armchair", at: { x: 2, z: 0 }, rotation: 0 },
] as const;

const events = { calendar: { items: [{ summary: "Dentist", start: { date: "2026-12-24" } }] } };

/** The crib's tools for an agent on a computer that reads plugins with `readSources`. */
const connect = async (readSources?: ReadSources) => {
  const held: { view: StoredView | null; reading: StoredViewReading | null } = {
    view: null,
    reading: null,
  };
  const { errands, went } = errandsAtOnce();
  const setHook = vi.fn(async () => {});
  const show = vi.fn(async (_cribId: string, uid: string, view: NewView, blocks: string) => {
    held.view = { ...view, builtBy: uid, builtAtMs: 1 };
    held.reading = {
      blocks,
      trouble: null,
      problem: null,
      readAtMs: 1,
      triedAtMs: 1,
      mendAskedAtMs: null,
    };
  });
  const { call, request } = await connectAgent(
    createCribTools({
      cribId: "crib-1",
      critterId: "pip",
      uid: "uid-1",
      store: { read: vi.fn(async () => ({ furniture, hooks: [] })), setHook },
      keepsakes: { read: vi.fn(), leave: vi.fn(), taskInHand: vi.fn() },
      boards: boardsInMemory(),
      sheets: sheetsInMemory(),
      memories: memoriesInMemory(),
      household: { read: vi.fn() },
      hires: hiresInMemory(),
      tasks: taskWritesSeen(),
      newId: () => "n1",
      errands,
      views: {
        watch: (_cribId, onChange) => {
          onChange(held.view === null ? [] : [held.view]);

          return () => {};
        },
        readReading: async () => held.reading,
        show,
      },
      readSources,
    }),
  );
  const text = async (name: string, args: Record<string, unknown> = {}) =>
    (await call(name, args)).content[0].text;

  return { call, text, request, held, show, setHook, went };
};

const showing = (more: Record<string, unknown> = {}) => ({
  furniture_id: "calendar-1",
  asked: "What the family has on",
  view: exampleView,
  ...more,
});

describe("the town's view tools", () => {
  it("read a view for real before showing it, once the critter is at its piece", async () => {
    const readSources = vi.fn<ReadSources>(async () => events);
    const { text, held, went, setHook } = await connect(readSources);

    expect(await text("view_guide", { furniture_id: "calendar-1" })).toContain("## calendar");
    expect(await text("read_view", { furniture_id: "calendar-1" })).toContain("no view yet");

    readSources.mockImplementation(async () => {
      expect(went.at(-1)).toMatchObject({ to: { furnitureId: "calendar-1" } });

      return events;
    });

    expect(await text("show_view", showing())).toContain(
      "The calendar now shows Family calendar: calendar (1 in it).",
    );
    expect(held.view).toMatchObject({ asked: "What the family has on", critterId: "pip" });
    expect(setHook).toHaveBeenCalledWith(
      "crib-1",
      "uid-1",
      expect.objectContaining({ hook: "today", everyMinutes: 0 }),
    );
    expect(await text("read_view", { furniture_id: "calendar-1" })).toContain("It reads well.");
  });

  it("show nothing that can't be read, and give the agent what it needs to put it right", async () => {
    const readSources: ReadSources = async () => ({ calendar: { events: events.calendar.items } });
    const { call, show } = await connect(readSources);
    const reply = await call("show_view", showing());

    expect(reply.isError).toBe(true);
    expect(reply.content[0].text).toContain("nothing in its answer matched");
    expect(reply.content[0].text).toContain(`calendar answered:\n{"events":[{"summary":"Dentist"`);
    expect(show).not.toHaveBeenCalled();
  });

  it("say what's wrong with a recipe, or a piece that can't show one", async () => {
    const { text } = await connect(async () => events);
    const unfinished = { ...exampleView, blocks: undefined };

    expect(await text("show_view", showing({ view: unfinished }))).toContain("blocks is missing");
    expect(
      await text(
        "show_view",
        showing({ view: { ...exampleView, glance: { hook: "unread", data: "1" } } }),
      ),
    ).toContain("no hook called unread");
    expect(await text("show_view", showing({ furniture_id: "sofa-1" }))).toContain(
      "can't show a view",
    );
    expect(await text("show_view", showing({ furniture_id: "shed" }))).toContain("no piece shed");
  });

  it("tell the agent when its critter isn't this computer's to build for", async () => {
    const { text, show } = await connect(async () => events);

    show.mockRejectedValue(new Error("permission-denied"));
    expect(await text("show_view", showing())).toContain("only the person running you");
  });

  it("aren't offered where nothing can read a plugin, as with punktown mcp", async () => {
    const { request } = await connect();
    const { tools } = (await request("tools/list", {})).result;

    expect(tools?.map(({ name }) => name)).not.toContain("show_view");
  });
});
