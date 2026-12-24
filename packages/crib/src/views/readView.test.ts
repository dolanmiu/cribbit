import { describe, expect, it } from "vitest";

import { readView } from "./readView";
import { sampleViews } from "./samples/sampleViews.test-utils";
import { type ViewDraft, viewSpec } from "./viewSpec";

const now = new Date(2026, 11, 24, 9, 45);

const read = (draft: ViewDraft, answers: Record<string, unknown>) =>
  readView(viewSpec.parse(draft), answers);

const listing = (data: string): ViewDraft => ({
  title: "Post",
  everyMinutes: 5,
  sources: { post: { plugin: "Post", tool: "list", arguments: {} } },
  blocks: [{ kind: "list", data }],
});

describe("readView", () => {
  it.each(Object.entries(sampleViews))("reads the sample view of %s", async (_name, sample) => {
    const reading = await read(sample.spec, sample.answers(now));

    expect(reading).toMatchObject({
      state: "read",
      blocks: sample.spec.blocks.map(({ kind }) => ({ kind })),
    });
  });

  it("puts each card under the list it belongs to", async () => {
    const { spec, answers } = sampleViews.board;
    const reading = await read(spec, answers(now));
    const [board] = reading.state === "read" ? reading.blocks : [];

    expect(board.kind === "board" && board.data.columns.map(({ cards }) => cards.length)).toEqual([
      3, 2, 2, 1,
    ]);
  });

  it("counts a day without sales as nothing sold, rather than leaving it out", async () => {
    const { spec, answers } = sampleViews.sales;
    const reading = await read(spec, answers(now));
    const chart = reading.state === "read" ? reading.blocks[1] : undefined;
    const points = chart?.kind === "chart" ? chart.data.series[0].points : [];

    expect(points).toHaveLength(30);
    expect(points[4]).toEqual({ x: "2026-11-29", y: 0 });
  });

  it("reads one thing on its own as a list of one, and none as an empty list", async () => {
    const recipe = listing(`{ "items": post.{ "title": subject } }`);

    await expect(read(recipe, { post: [{ subject: "Bill" }] })).resolves.toMatchObject({
      blocks: [{ data: { items: [{ title: "Bill" }] } }],
    });
    await expect(read(recipe, { post: [] })).resolves.toMatchObject({
      state: "read",
      blocks: [{ data: { items: [] } }],
    });
  });

  it("says which block broke, and why, when a service changes its answer", async () => {
    const { spec, answers } = sampleViews.trains;
    const { departures } = answers(now) as { departures: { trainServices: object[] } };
    const renamed = departures.trainServices.map((service) => ({
      ...service,
      std: undefined,
      scheduled: "09:52",
    }));

    await expect(
      read(spec, { departures: { ...departures, trainServices: renamed } }),
    ).resolves.toMatchObject({
      state: "broken",
      problems: [{ block: 0, reason: "services › due is missing" }],
    });
  });

  it("calls a view broken, not empty, when nothing in the answer matched", async () => {
    const { spec, answers } = sampleViews.calendar;
    const { calendar } = answers(now);

    await expect(read(spec, { calendar: { events: calendar.items } })).resolves.toMatchObject({
      state: "broken",
      problems: [{ reason: expect.stringContaining("nothing in its answer matched") }],
    });
  });

  it("stops a recipe that runs away", async () => {
    const runaway = listing(`($f := function($n) { 1 + $f($n + 1) }; { "items": $f(1) })`);

    await expect(read(runaway, { post: [] })).resolves.toMatchObject({ state: "broken" });
  });

  it("refuses a date it can't read rather than drawing it at the wrong time", async () => {
    const recipe = listing(`{ "items": post.{ "title": subject, "at": sent } }`);

    await expect(
      read(recipe, { post: [{ subject: "Bill", sent: "24th of December" }] }),
    ).resolves.toMatchObject({
      state: "broken",
      problems: [{ reason: expect.stringContaining("items › at: Expected a date") }],
    });
  });

  it("reads an empty list as empty, whatever else its service sends", async () => {
    const { spec } = sampleViews.calendar;
    const quietWeek = { items: [], defaultReminders: [{ method: "popup", minutes: 10 }] };

    await expect(read(spec, { calendar: quietWeek })).resolves.toMatchObject({
      state: "read",
      blocks: [{ data: { events: [] } }],
    });
  });

  it("reads a list with nothing due on it as empty, not broken", async () => {
    const recipe = listing(`{ "items": post[due = $today].{ "title": subject } }`);
    const answers = { post: [{ subject: "Bill", due: "2026-12-30" }] };
    const spec = viewSpec.parse(recipe);

    await expect(readView(spec, answers, { today: "2026-12-24" })).resolves.toMatchObject({
      blocks: [{ data: { items: [] } }],
    });
    await expect(readView(spec, answers, { today: "2026-12-30" })).resolves.toMatchObject({
      blocks: [{ data: { items: [{ title: "Bill" }] } }],
    });
  });
});
