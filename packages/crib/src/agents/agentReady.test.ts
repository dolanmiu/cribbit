// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { KeyChoice, KeyRing } from "../keys/keyRing";
import { keyWith } from "../keys/keys.test-utils";
import { cribWith, startRunner, stopStarted } from "./taskRunner.test-utils";

beforeEach(() => void vi.useFakeTimers());
afterEach(async () => {
  await stopStarted();
  vi.useRealTimers();
});

const fixing = { id: "t1", title: "Fix the flaky test", order: 1, state: "queued" } as const;
const spent: KeyChoice = { kind: "spent", why: "“Work” has used its quota for December 2026." };

/** A ring whose next choice the test sets. */
const ringOf = (first: KeyChoice) => {
  const choose = vi.fn<KeyRing["choose"]>(async () => first);

  return { choose, ring: { choose, warning: async () => null } satisfies KeyRing };
};

const start = (keys: KeyRing, turns?: Parameters<typeof startRunner>[3]) =>
  startRunner(undefined, undefined, undefined, turns, undefined, undefined, undefined, keys);

const settle = () => vi.advanceTimersByTimeAsync(0);

describe("waiting for an API key", () => {
  it("starts a task's agent with the key chosen for it", async () => {
    const { taskRunner, runs } = start(ringOf({ kind: "key", key: keyWith() }).ring);

    taskRunner.look(cribWith([fixing]));
    await settle();

    expect(runs).toHaveLength(1);
    expect(runs[0].task.key).toEqual(keyWith());
  });

  it("lets an agent with no key added sign in by itself", async () => {
    const { taskRunner, runs } = start(ringOf({ kind: "own" }).ring);

    taskRunner.look(cribWith([fixing]));
    await settle();

    expect(runs[0].task.key).toBeNull();
  });

  it("keeps the task queued while every key is spent, says why once, and looks again", async () => {
    const { ring, choose } = ringOf(spent);
    const { taskRunner, runs, states, latest } = start(ring);
    const waiting = `Waiting for an API key: ${spent.kind === "spent" ? spent.why : ""}`;

    taskRunner.look(cribWith([fixing]));
    await vi.advanceTimersByTimeAsync(40_000);

    expect(runs).toHaveLength(0);
    expect(states()).toEqual([]);
    expect(latest()?.activity.filter((line) => line === waiting)).toHaveLength(1);
    expect(choose.mock.calls.length).toBeGreaterThan(1);

    // A quota raised, or a new month.
    choose.mockResolvedValue({ kind: "key", key: keyWith() });
    await vi.advanceTimersByTimeAsync(15_000);

    expect(runs).toHaveLength(1);
  });

  it("doesn't start an agent when its keys can't be read", async () => {
    const { ring, choose } = ringOf(spent);

    choose.mockRejectedValue(new Error("This computer's list of API keys can't be read."));
    const { taskRunner, runs, latest } = start(ring);

    taskRunner.look(cribWith([fixing]));
    await settle();

    expect(runs).toHaveLength(0);
    expect(latest()?.activity.at(-1)).toBe(
      "Waiting for an API key: This computer's list of API keys can't be read.",
    );
  });

  it("takes no turn from this computer's other agents while it has no key", async () => {
    const take = vi.fn(async () => () => {});
    const { taskRunner } = start(ringOf(spent).ring, { take });

    taskRunner.look(cribWith([fixing]));
    await vi.advanceTimersByTimeAsync(40_000);

    expect(take).not.toHaveBeenCalled();
  });

  it("chooses again if its turn was long in coming, as others spend meanwhile", async () => {
    const { ring, choose } = ringOf({ kind: "key", key: keyWith() });
    const home = keyWith({ id: "home", name: "Home" });
    let grant = () => {};
    const { taskRunner, runs } = start(ring, {
      take: () => new Promise((resolve) => (grant = () => resolve(() => {}))),
    });

    taskRunner.look(cribWith([fixing]));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(runs).toHaveLength(0);

    choose.mockResolvedValue({ kind: "key", key: home });
    grant();
    await settle();

    expect(runs[0].task.key).toEqual(home);
  });

  it("stops looking once the task is taken back, or the runner stops", async () => {
    const { ring, choose } = ringOf(spent);
    const { taskRunner } = start(ring);

    taskRunner.look(cribWith([fixing]));
    await settle();
    taskRunner.look(cribWith([]));
    choose.mockClear();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(choose).not.toHaveBeenCalled();

    taskRunner.look(cribWith([fixing]));
    await settle();
    await taskRunner.stop();
    choose.mockClear();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(choose).not.toHaveBeenCalled();
  });
});
