import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";
import { runnerSettings, serverPath } from "@punktown/models";

import { joinRoster } from "./serverRoster";

vi.mock(
  "firebase/firestore",
  async () => (await import("@punktown/crib/testing/fakeFirestore")).firestore.module,
);

/** A server's entry, last beating `secondsBefore` this one's stamps. */
const beatBefore = (secondsBefore: number) => {
  const at = { toMillis: () => firestore.stampedAt - secondsBefore * 1000 };

  return { startedAt: at, heartbeatAt: at };
};

const join = () => {
  const onChange = vi.fn();
  const log = vi.fn();
  const roster = joinRoster(db, "a", { onChange, onError: vi.fn(), log });

  return { roster, onChange, log };
};

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  vi.useRealTimers();
  resetFirestore();
});

describe("joinRoster", () => {
  it("names the servers still beating by its own beat, and clears away those long gone", async () => {
    firestore.docs.set(serverPath("b"), beatBefore(runnerSettings.heartbeatSeconds));
    firestore.docs.set(serverPath("c"), beatBefore(runnerSettings.staleAfterSeconds + 1));
    firestore.docs.set(serverPath("d"), beatBefore(runnerSettings.forgetAfterSeconds + 1));
    const { roster, onChange } = join();

    await vi.waitFor(() => expect(firestore.docs.has(serverPath("d"))).toBe(false));
    expect([...(onChange.mock.lastCall?.[0] as string[])].sort()).toEqual(["a", "b"]);
    expect(firestore.docs.has(serverPath("c"))).toBe(true);

    await roster.leave();
  });

  it("beats as a runner does, until it leaves the roster", async () => {
    const { roster } = join();
    const own = () => firestore.docs.get(serverPath("a"));

    firestore.docs.set(serverPath("a"), { ...own(), ...beatBefore(60) });
    await vi.advanceTimersByTimeAsync(runnerSettings.heartbeatSeconds * 1000);

    expect((own()?.heartbeatAt as { toMillis: () => number }).toMillis()).toBe(firestore.stampedAt);

    await roster.leave();
    await vi.advanceTimersByTimeAsync(runnerSettings.heartbeatSeconds * 1000);

    expect(own()).toBeUndefined();
  });

  it("says when a beat doesn't land, and carries on", async () => {
    const { roster, log } = join();

    firestore.commits.before = () => {
      throw new Error("Offline");
    };
    await vi.advanceTimersByTimeAsync(runnerSettings.heartbeatSeconds * 1000);

    expect(log).toHaveBeenCalledWith("Couldn't beat on the roster: Offline");

    firestore.commits.before = () => {};
    await roster.leave();
  });
});
