// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentErrand } from "@punktown/models";

import { meadowGrid } from "../ground/town/grid/meadowGrid";
import type { HomePlan } from "../ground/town/homePlan";
import { island, nearPlots, townWith } from "../ground/town/town.test-utils";
import type { StandingPiece } from "../runningCrib";
import { sampleCrib } from "../sampleCrib.test-utils";
import { createErrands } from "./errands";

const piece = (id: string, kind: StandingPiece["kind"], x: number, z: number): StandingPiece => ({
  id,
  kind,
  at: { x, z },
  rotation: 0,
});

const signal = () => new AbortController().signal;

/** Pip's errands, in a crib holding `furniture`, with a task under way and Pip settled at its desk. */
const atWork = async (
  furniture: readonly StandingPiece[] = [],
  neighbour: AgentErrand | null = null,
  home?: HomePlan,
) => {
  const sample = sampleCrib();
  const crib = {
    ...sample,
    furniture,
    critters: sample.critters.map((critter) =>
      critter.id === "clover" ? { ...critter, errand: neighbour } : critter,
    ),
  };
  const sent: { errand: AgentErrand | null; workingAt: string | null }[] = [];
  const errands = createErrands({
    critterId: "pip",
    crib: () => crib,
    ...(home === undefined ? {} : { home: () => home }),
    send: async (errand, workingAt) => {
      sent.push({ errand, workingAt });
    },
  });

  errands.start();
  await vi.advanceTimersByTimeAsync(30_000);

  /** Uses a tool at `to`, saying how it went with `work`. */
  const use = (
    tool: string,
    to: Parameters<typeof errands.goTo>[0] | null,
    work: () => Promise<string> = async () => "done",
    given = signal(),
    problemOf: (said: string) => string | null = () => null,
  ) =>
    errands.run(
      tool,
      given,
      async () => {
        if (to !== null) {
          await errands.goTo(to);
        }

        return work();
      },
      problemOf,
    );

  return { errands, sent, use, last: () => sent.at(-1) };
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("createErrands", () => {
  it("holds a tool until the critter has had time to walk there, then sends it home", async () => {
    const { sent, use, last } = await atWork([piece("cal", "calendar", 0, 5)]);
    const work = vi.fn(async () => "Two events.");
    const using = use("Calendar: List events", { kind: "calendar" }, work);

    await vi.advanceTimersByTimeAsync(0);

    const { errand, workingAt } = sent[0];

    expect(workingAt).toBe("cal");
    expect(errand).toMatchObject({
      tool: "Calendar: List events",
      yard: null,
      over: false,
      problem: null,
    });
    expect(errand?.seconds).toBeGreaterThan(1);

    await vi.advanceTimersByTimeAsync((errand?.seconds ?? 0) * 1000 - 50);
    expect(work).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100);
    expect(await using).toBe("Two events.");
    // It stays a moment, in case its agent's next tool is there too.
    expect(sent).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(2000);
    expect(last()).toEqual({ errand: null, workingAt: null });
  });

  it("sends the critter upstairs, saying which floor, and gives it time for the stairs", async () => {
    const [plot] = nearPlots;
    const { middle } = meadowGrid.plots[plot];
    const home = { ...island, town: townWith({ [plot]: 2 }) };
    const chest = piece("chest", "toy-chest", middle.x, middle.z);
    const seconds = async (storey: number): Promise<number> => {
      const { sent, use } = await atWork([{ ...chest, storey }], null, home);

      void use("Look in the chest", { furnitureId: "chest" }).catch(() => {});
      await vi.advanceTimersByTimeAsync(0);
      expect(sent[0].errand?.storey ?? 0).toBe(storey);
      expect(Object.keys(sent[0].errand?.spot ?? {}).sort()).toEqual(["x", "z"]);

      return sent[0].errand?.seconds ?? 0;
    };

    expect(await seconds(1)).toBeGreaterThan(await seconds(0));
  });

  it("doesn't walk again for another tool at the piece it's still standing at", async () => {
    const { sent, use } = await atWork([piece("cal", "calendar", 0, 5)]);

    void use("List events", { kind: "calendar" });
    await vi.advanceTimersByTimeAsync(20_000 - 19_000);
    await vi.advanceTimersByTimeAsync((sent[0].errand?.seconds ?? 0) * 1000 - 900);

    const next = vi.fn(async () => "done");

    await use("Add an event", { kind: "calendar" }, next);

    expect(next).toHaveBeenCalledOnce();
    expect(sent.map(({ errand }) => errand?.seconds)).toEqual([expect.any(Number), 0]);
    expect(sent[1].errand?.spot).toEqual(sent[0].errand?.spot);
  });

  it("does one thing at a time, since the critter has only one body", async () => {
    const { use } = await atWork([piece("cal", "calendar", 0, 5)]);
    const order: string[] = [];
    const both = [
      use("List events", { kind: "calendar" }, async () => `${order.push("calendar")}`),
      use("Post a letter", { yard: "letterbox" }, async () => `${order.push("letterbox")}`),
      use("List critters", null, async () => `${order.push("nowhere")}`),
    ];

    await vi.advanceTimersByTimeAsync(60_000);
    await Promise.all(both);

    expect(order).toEqual(["calendar", "letterbox", "nowhere"]);
  });

  it("says over its head why a tool didn't work, and goes on saying it back at its desk", async () => {
    const { sent, use, last } = await atWork([piece("cal", "calendar", 0, 5)]);
    const using = use(
      "List events",
      { kind: "calendar" },
      async () => "Sign in\n  again.",
      signal(),
      (said) => said,
    );

    await vi.advanceTimersByTimeAsync(20_000);
    // The agent hears of it as it was.
    expect(await using).toBe("Sign in\n  again.");
    expect(sent[1].errand).toMatchObject({ over: false, problem: "Sign in again." });
    expect(last()?.errand).toMatchObject({ over: true, problem: "Sign in again." });

    await use("List critters", null);
    expect(last()?.errand).toBeNull();
  });

  it("fails a tool with nowhere to be used, without using it", async () => {
    const { errands, use, last } = await atWork();
    const work = vi.fn(async () => "done");
    const why =
      "No calendar stands in the crib: the household buys one in the meadow, in Buy mode.";

    expect(errands.whyNot({ kind: "calendar" })).toBe(why);
    expect(errands.whyNot({ kind: "letterbox" })).toBeNull();
    await expect(use("List events", { kind: "calendar" }, work)).rejects.toThrow(why);
    expect(work).not.toHaveBeenCalled();
    expect(last()?.errand).toMatchObject({ over: true, problem: why });
  });

  it("gives up a tool that's called off on the way, and goes on to the next", async () => {
    const { use } = await atWork([piece("cal", "calendar", 0, 5)]);
    const calling = new AbortController();
    const work = vi.fn(async () => "done");
    const using = use("List events", { kind: "calendar" }, work, calling.signal);
    const calledOff = expect(using).rejects.toThrow("called off");

    await vi.advanceTimersByTimeAsync(500);
    calling.abort();
    await calledOff;

    expect(work).not.toHaveBeenCalled();
    expect(await use("List critters", null)).toBe("done");
  });

  it("drops the tool under way when the task ends, and uses none until the next", async () => {
    const { errands, sent, use } = await atWork([piece("cal", "calendar", 0, 5)]);
    const using = expect(use("List events", { kind: "calendar" })).rejects.toThrow("called off");

    await vi.advanceTimersByTimeAsync(500);
    errands.stop();
    await using;
    await expect(use("List critters", null)).rejects.toThrow("No task is under way");
    await vi.advanceTimersByTimeAsync(10_000);

    // Its status sends it on from there, so nothing more is written.
    expect(sent).toHaveLength(1);
  });

  it("stands beside a critter already at the piece, rather than on top of it", async () => {
    const board = piece("board", "kanban-board", 0, 5);
    const alone = await atWork([board]);

    void alone.use("Read the board", { furnitureId: "board" });
    await vi.advanceTimersByTimeAsync(0);

    const first = alone.sent[0].errand;
    const { sent, use } = await atWork([board], first);

    void use("Read the board", { furnitureId: "board" });
    await vi.advanceTimersByTimeAsync(0);

    expect(sent[0].errand?.spot).not.toEqual(first?.spot);
  });
});
