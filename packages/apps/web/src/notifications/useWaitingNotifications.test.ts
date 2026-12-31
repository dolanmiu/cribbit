import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { QueuedTask } from "@punktown/crib";

import type { CribSnapshot } from "../crib/cribSnapshot";
import { sampleCrib } from "../crib/sampleCrib.test-utils";
import { useWaitingNotifications } from "./useWaitingNotifications";

/** The notifications shown, as the browser would show them. */
const shown: FakeNotification[] = [];

class FakeNotification {
  static permission: NotificationPermission = "granted";
  static requestPermission = vi.fn(async () => FakeNotification.permission);
  onclick: (() => void) | null = null;
  readonly close = vi.fn();

  constructor(
    readonly title: string,
    readonly options: NotificationOptions,
  ) {
    shown.push(this);
  }
}

const crib = sampleCrib();
const work = crib.tasks.find(({ critterId }) => critterId === "pip")!;

/** The sample crib, with Pip's work `finished` to look over, or in hand. */
const withWork = (finished: Partial<QueuedTask> | null): CribSnapshot => ({
  ...crib,
  tasks: [finished === null ? work : { ...work, state: "done", report: "Tidied it.", ...finished }],
});

const inSight = (focused: boolean) => vi.spyOn(document, "hasFocus").mockReturnValue(focused);

beforeEach(() => {
  shown.length = 0;
  FakeNotification.permission = "granted";
  vi.stubGlobal("Notification", FakeNotification);
  localStorage.setItem("punktown.notifyWhenAway", "on");
  inSight(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("useWaitingNotifications", () => {
  it("tells of what a critter starts waiting on while the meadow is away, once, until it's over", () => {
    const { rerender } = renderHook(({ at }) => useWaitingNotifications(at), {
      initialProps: { at: withWork(null) },
    });

    rerender({ at: withWork({}) });
    rerender({ at: withWork({ updatedAtMs: 1 }) });

    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({
      title: "Pip finished",
      options: { body: work.title, tag: `review:${work.id}` },
    });

    rerender({ at: withWork({ review: { verdict: "accepted", by: "pip-uid", atMs: 2 } }) });

    expect(shown[0].close).toHaveBeenCalledOnce();
  });

  it("brings the meadow forward when one is clicked", () => {
    const focus = vi.spyOn(window, "focus").mockImplementation(() => {});
    const { rerender } = renderHook(({ at }) => useWaitingNotifications(at), {
      initialProps: { at: withWork(null) },
    });

    rerender({ at: withWork({}) });
    shown[0].onclick?.();

    expect(focus).toHaveBeenCalledOnce();
    expect(shown[0].close).toHaveBeenCalledOnce();
  });

  it("leaves what already waits, and what the meadow showed in sight, to the meadow", () => {
    const { rerender } = renderHook(({ at }) => useWaitingNotifications(at), {
      initialProps: { at: withWork({}) },
    });

    rerender({ at: withWork({ updatedAtMs: 1 }) });
    inSight(true);
    rerender({ at: withWork({ id: "later" }) });
    inSight(false);
    rerender({ at: withWork({ id: "later", updatedAtMs: 1 }) });

    expect(shown).toEqual([]);
  });

  it("tells nothing to someone who hasn't turned it on, or whose browser won't", () => {
    const { rerender } = renderHook(({ at }) => useWaitingNotifications(at), {
      initialProps: { at: withWork(null) },
    });

    localStorage.clear();
    rerender({ at: withWork({}) });
    localStorage.setItem("punktown.notifyWhenAway", "on");
    FakeNotification.permission = "denied";
    rerender({ at: withWork({ id: "later" }) });

    expect(shown).toEqual([]);
  });
});
