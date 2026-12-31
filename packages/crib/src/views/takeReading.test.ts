import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { viewSettings } from "@punktown/models";

import { sampleViews } from "./samples/sampleViews.test-utils";
import { SourceTrouble } from "./sourceTrouble";
import { blocksFrom, chatPageFrom, specFrom } from "./storedText";
import { takeOlderPage, takeReading } from "./takeReading";
import { exampleView, viewGuide } from "./viewGuide";
import { type ViewDraft, viewSpec } from "./viewSpec";

const now = new Date(2026, 11, 24, 9, 45);

const example = viewSpec.parse(exampleView);

/** A calendar service's answer with these events on it, each at half past nine. */
const calendarWith = (...events: readonly (readonly [summary: string, day: string])[]) => ({
  calendar: {
    items: events.map(([summary, day]) => ({
      summary,
      start: { dateTime: `${day}T09:30:00Z` },
      end: { dateTime: `${day}T10:30:00Z` },
    })),
  },
});

const post = (draft: Partial<ViewDraft> = {}) =>
  viewSpec.parse({
    title: "Post",
    everyMinutes: 5,
    sources: { post: { plugin: "Post", tool: "list_post" } },
    blocks: [{ kind: "list", data: `{ "items": post.{ "title": subject } }` }],
    ...draft,
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("takeReading", () => {
  it("reads what the guide shows agents, down to what the calendar says at a glance", async () => {
    const taken = await takeReading(example, async () =>
      calendarWith(["Dentist", "2026-12-24"], ["Lunch", "2026-12-24"], ["Football", "2026-12-26"]),
    );

    expect(taken).toMatchObject({
      kind: "read",
      glance: "Dentist, Lunch",
      holds: "calendar (3 in it)",
    });
    expect(taken.kind === "read" && blocksFrom(taken.blocks)).toMatchObject([
      { kind: "calendar", data: { events: [{ title: "Dentist" }, {}, {}] } },
    ]);

    await expect(takeReading(example, async () => calendarWith())).resolves.toMatchObject({
      glance: "Nothing on today",
    });
  });

  it("shows something at a glance even when the recipe gives nothing, or too much", async () => {
    const glancing = (data: string) =>
      takeReading(post({ glance: { hook: "unread", data } }), async () => ({
        post: [{ subject: "Bill" }],
      }));

    await expect(glancing("$count(post)")).resolves.toMatchObject({ glance: "1" });
    await expect(glancing("post[subject = 'x'].subject")).resolves.toMatchObject({ glance: "0" });
    await expect(glancing("post.subject")).resolves.toMatchObject({
      kind: "trouble",
      problem: expect.stringContaining("A count is a whole number"),
    });
  });

  it("tells a service that changed from one that can't be reached", async () => {
    await expect(
      takeReading(post(), async () => ({ post: [{ headline: "Bill" }] })),
    ).resolves.toMatchObject({
      trouble: "changed",
      problem: expect.stringContaining("Block 1 (list): items › title is missing"),
      answers: { post: [{ headline: "Bill" }] },
    });
    await expect(
      takeReading(post(), async () => {
        throw new Error("Failed to fetch");
      }),
    ).resolves.toMatchObject({ trouble: "unreachable", problem: "Failed to fetch" });
    await expect(
      takeReading(post(), async () => {
        throw new SourceTrouble("changed", "Post has no tool called list_post.");
      }),
    ).resolves.toMatchObject({ trouble: "changed" });
  });

  it("turns away more than one document can hold", async () => {
    const letters = Array.from({ length: 190 }, () => ({ subject: "x".repeat(1900) }));

    await expect(takeReading(post(), async () => ({ post: letters }))).resolves.toMatchObject({
      trouble: "changed",
      problem: expect.stringContaining(`${viewSettings.readingLength}: ask for less`),
    });
  });
});

describe("takeOlderPage", () => {
  it("reads only the chat, from the page asked for", async () => {
    const { spec, answers } = sampleViews.chat;
    const read = vi.fn(async () => answers(now));
    const taken = await takeOlderPage(viewSpec.parse(spec), "page-2", read);

    expect(read).toHaveBeenCalledWith(expect.anything(), "page-2");
    expect(taken.kind === "read" && chatPageFrom(taken.page)?.messages.length).toBeGreaterThan(0);
    await expect(takeOlderPage(post(), "page-2", read)).resolves.toMatchObject({ kind: "trouble" });
  });
});

describe("what's stored", () => {
  it("is checked before it's drawn, since it came from another computer", () => {
    expect(specFrom(JSON.stringify(exampleView))).toEqual(example);
    expect(specFrom("{}")).toBeNull();
    expect(specFrom("not json")).toBeNull();
    expect(blocksFrom(`[{"kind":"list","data":{"items":[]}}]`)).toEqual([
      { kind: "list", data: { items: [] } },
    ]);
    expect(blocksFrom(`[{"kind":"hologram","data":{}}]`)).toBeNull();
    expect(blocksFrom(`[{"kind":"list","data":{"items":[{"at":"later"}]}}]`)).toBeNull();
    expect(blocksFrom(`[null]`)).toBeNull();
    expect(blocksFrom(`{}`)).toBeNull();
  });
});

describe("viewGuide", () => {
  it("shows every kind of block with the shape it draws, and what the piece can glance", () => {
    const guide = viewGuide("calendar");

    expect(guide).toContain("## departures");
    expect(guide).toMatch(
      /## calendar\n.*\n\{\n {2}events: \[\{\n {4}title: string\n {4}starts: date/,
    );
    expect(guide).toContain("today (text)");
    expect(viewGuide("bookshelf")).toContain("so leave glance out");
  });
});
