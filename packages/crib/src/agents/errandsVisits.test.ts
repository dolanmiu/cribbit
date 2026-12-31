// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentErrand } from "@punktown/models";

import { distance } from "../ground/geometry/vec2";
import { yardOf } from "../ground/places/yard";
import { island } from "../ground/town/town.test-utils";
import { sampleCrib } from "../sampleCrib.test-utils";
import { createErrands } from "./errands";

/** Where the sample household works. */
const { desks } = yardOf(island, sampleCrib().furniture, sampleCrib().critters.length);

const signal = () => new AbortController().signal;

/** Lets everything that's ready happen, without the clock moving on. */
const settle = () => vi.advanceTimersByTimeAsync(0);

/** A critter's errands with a task under way, settled at its desk; Pip's desk is the first, Bramble's the third. */
const atWork = async (critterId = "pip") => {
  const crib = sampleCrib();
  const sent: (AgentErrand | null)[] = [];
  const errands = createErrands({
    critterId,
    crib: () => crib,
    home: () => island,
    send: async (errand) => {
      sent.push(errand);
    },
  });

  errands.start();
  await vi.advanceTimersByTimeAsync(30_000);

  const use = (work: () => Promise<string>) =>
    errands.run("Use a tool", signal(), work, () => null);
  /** Walks over to ask `other` something, which `reply` answers. */
  const ask = (other: string, reply: () => Promise<string>) =>
    errands.run(
      "Ask another critter something",
      signal(),
      async () => {
        await errands.goTo({ critterId: other });

        return reply();
      },
      () => null,
    );

  return { errands, sent, use, ask };
};

/** Something under way until it's told what it came to. */
const underWay = () => {
  let finish: (said: string) => void = () => {};
  const done = new Promise<string>((resolve) => {
    finish = resolve;
  });

  return { work: vi.fn(() => done), finish: (said: string) => finish(said) };
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("a critter asking another something", () => {
  it("walks to the other's desk before it asks, says who it's asking, then goes home", async () => {
    const { sent, ask } = await atWork();
    const reply = vi.fn(async () => "In March.");
    const asking = ask("bramble", reply);

    await settle();

    const [errand] = sent;

    expect(errand).toMatchObject({ tool: "Asking Bramble", yard: null, over: false });
    expect(distance(errand?.spot ?? { x: 0, z: 0 }, desks[2].spot)).toBeLessThan(0.7);
    expect(errand?.seconds).toBeGreaterThan(0.5);

    await vi.advanceTimersByTimeAsync((errand?.seconds ?? 0) * 1000 - 50);
    expect(reply).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100);
    expect(await asking).toBe("In March.");

    await vi.advanceTimersByTimeAsync(2000);
    expect(sent.at(-1)).toBeNull();
  });

  it("walks on from one neighbour to the next", async () => {
    const { sent, ask } = await atWork();
    const both = Promise.all([
      ask("bramble", async () => "No idea."),
      ask("clover", async () => "In March."),
    ]);

    await vi.advanceTimersByTimeAsync(60_000);
    await both;

    const walks = sent.filter((errand) => errand !== null);

    expect(walks.map(({ tool }) => tool)).toEqual(["Asking Bramble", "Asking Clover"]);
    expect(walks[1].seconds).toBeGreaterThan(0.5);
  });

  it("doesn't set off for one who has left the town", async () => {
    const { ask } = await atWork();
    const reply = vi.fn(async () => "Hello?");

    await expect(ask("fern", reply)).rejects.toThrow("left the town");
    expect(reply).not.toHaveBeenCalled();
  });
});

describe("a critter asked something", () => {
  it("puts down the tool in hand first, and picks up the next once it has answered", async () => {
    const { errands, use } = await atWork();
    const tool = underWay();
    const answer = underWay();
    const next = vi.fn(async () => "done");

    void use(tool.work);
    void use(next);
    await settle();

    const visit = errands.receive(signal(), answer.work);

    await settle();
    expect(answer.work).not.toHaveBeenCalled();

    tool.finish("done");
    await settle();
    expect(answer.work).toHaveBeenCalledOnce();
    expect(next).not.toHaveBeenCalled();

    answer.finish("In March.");
    expect(await visit).toBe("In March.");
    await settle();
    expect(next).toHaveBeenCalledOnce();
  });

  it("answers with no task under way, when its tools can't be used", async () => {
    const { errands } = await atWork();

    errands.stop();

    expect(await errands.receive(signal(), async () => "In March.")).toBe("In March.");
  });

  it("answers while it's out asking someone else, so two asking each other both hear", async () => {
    const pip = await atWork("pip");
    const bramble = await atWork("bramble");
    const answers = Promise.all([
      pip.ask("bramble", () => bramble.errands.receive(signal(), async () => "From Bramble.")),
      bramble.ask("pip", () => pip.errands.receive(signal(), async () => "From Pip.")),
    ]);

    await vi.advanceTimersByTimeAsync(30_000);

    expect(await answers).toEqual(["From Bramble.", "From Pip."]);
  });

  it("answers while it waits on you, however long you take", async () => {
    const { errands } = await atWork();
    const you = underWay();

    void errands.meanwhile(you.work);
    await settle();
    expect(you.work).toHaveBeenCalledOnce();

    expect(await errands.receive(signal(), async () => "In March.")).toBe("In March.");
  });

  it("doesn't answer one who left before it was free, and gets on with its work", async () => {
    const { errands, use } = await atWork();
    const tool = underWay();
    const visitor = new AbortController();
    const answer = vi.fn(async () => "In March.");
    const next = vi.fn(async () => "done");

    void use(tool.work);
    await settle();

    const visit = expect(errands.receive(visitor.signal, answer)).rejects.toThrow("left");

    visitor.abort();
    await visit;
    tool.finish("done");
    await use(next);

    expect(answer).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });
});
