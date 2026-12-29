import { describe, expect, it, vi } from "vitest";

import { knownAgents } from "../agents/knownAgents";
import type { SpendEntry, SpendLedger } from "../spending/ledger";
import type { AgentKey } from "./agentKeys";
import { keyRing } from "./keyRing";
import { keyWith, paidBy } from "./keys.test-utils";
import { usageOf, usageWords } from "./keyUsage";

const launchOf = (agent: string): readonly string[] =>
  knownAgents.find(({ id }) => id === agent)?.launch ?? [];

const work = keyWith();
const home = keyWith({ id: "home", name: "Home", quota: { limit: 10, unit: "USD" } });

const ringOf = (keys: readonly AgentKey[], entries: readonly SpendEntry[] = []) => {
  const read = vi.fn<SpendLedger["read"]>(async () => [...entries]);
  const ring = keyRing({ list: async () => keys }, { read }, () => Date.UTC(2026, 11, 29));

  return { ring, read };
};

describe("choosing a key", () => {
  it("uses each until its quota is gone, then the next", async () => {
    const choose = (entries: readonly SpendEntry[]) =>
      ringOf([work, home], entries).ring.choose(launchOf("claude"));

    expect(await choose([])).toEqual({ kind: "key", key: work });
    expect(await choose([paidBy(work, 19.99)])).toEqual({ kind: "key", key: work });
    expect(await choose([paidBy(work, 12), paidBy(work, 8)])).toEqual({ kind: "key", key: home });
    expect(await choose([paidBy(work, 25), paidBy(home, 10)])).toEqual({
      kind: "spent",
      why: "Every Claude key has used its quota for December 2026.",
    });
  });

  it("counts only this month, and only what each key itself paid", async () => {
    const { ring, read } = ringOf([work], [paidBy(null, 500), paidBy(home, 500)]);

    expect(await ring.choose(launchOf("claude"))).toEqual({ kind: "key", key: work });
    expect(read).toHaveBeenCalledExactlyOnceWith("2026-12");
  });

  it("names the only key when it's spent", async () => {
    expect(await ringOf([work], [paidBy(work, 20)]).ring.choose(launchOf("claude"))).toEqual({
      kind: "spent",
      why: "“Work” has used its quota for December 2026.",
    });
  });

  it("never runs out of a key with no quota", async () => {
    const endless = keyWith({ quota: null });

    expect(
      await ringOf([endless], [paidBy(endless, 9000)]).ring.choose(launchOf("claude")),
    ).toEqual({ kind: "key", key: endless });
  });

  it("leaves an agent with no key added to sign in by itself", async () => {
    const { ring, read } = ringOf([work], [paidBy(work, 100)]);

    expect(await ring.choose(launchOf("gemini"))).toEqual({ kind: "own" });
    expect(await ring.choose(["my-own-agent"])).toEqual({ kind: "own" });
    expect(read).not.toHaveBeenCalled();
  });

  it("chooses nothing when the keys or the ledger can't be read", async () => {
    const broken = async (): Promise<never> => {
      throw new Error("denied");
    };

    await expect(
      keyRing({ list: broken }, { read: async () => [] }).choose(launchOf("claude")),
    ).rejects.toThrow("denied");
    await expect(
      keyRing({ list: async () => [work] }, { read: broken }).choose(launchOf("claude")),
    ).rejects.toThrow("denied");
  });
});

describe("warning of a key", () => {
  it("speaks up from 80% of its quota, and again once it's gone", async () => {
    const warn = (dollars: number) => ringOf([work], [paidBy(work, dollars)]).ring.warning(work);

    expect(await warn(15.9)).toBeNull();
    expect(await warn(16)).toBe("“Work” has used over 80% of its quota for December 2026.");
    expect(await warn(20)).toBe("“Work” has used up its quota for December 2026.");
  });

  it("goes by the quota as it stands, and says nothing of a key taken away", async () => {
    const raised = keyWith({ quota: { limit: 100, unit: "USD" } });

    expect(await ringOf([raised], [paidBy(work, 20)]).ring.warning(work)).toBeNull();
    expect(await ringOf([], [paidBy(work, 20)]).ring.warning(work)).toBeNull();
  });
});

describe("how far through its quota a key is", () => {
  const words = (key: AgentKey, entries: readonly SpendEntry[]) =>
    usageWords(key, usageOf(key, entries));

  it("says so in what its agent counts in", () => {
    const gemini = keyWith({ agent: "gemini", quota: { limit: 5_000_000, unit: "tokens" } });

    expect(words(work, [paidBy(work, 12.4)])).toBe("$12.40 of $20.00, 62%");
    expect(words(gemini, [paidBy(gemini, null, 1_200_000)])).toBe("1.2M tokens of 5M tokens, 24%");
    expect(words(keyWith({ quota: null }), [paidBy(work, 3)])).toBe("$3.00, no quota");
  });

  it("never rounds up to all of it, and counts the calls that didn't say", () => {
    const usage = usageOf(work, [paidBy(work, 19.99), paidBy(work, null, 400)]);

    expect(usageWords(work, usage)).toBe("$19.99 of $20.00, 99%");
    expect(usage).toMatchObject({ standing: "nearly", unsaid: 1 });
  });
});
