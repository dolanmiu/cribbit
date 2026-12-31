// @vitest-environment node
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ledgerIn, type SpendEntry } from "@punktown/crib/spending";

import { runSpendingCommand } from "./spendingCommand";
import { spendingFiles, spendingFolder } from "./spendingFiles";

let configDir: string;

beforeEach(async () => {
  configDir = await mkdtemp(join(tmpdir(), "punktown-spending-"));
});

afterEach(async () => {
  await rm(configDir, { recursive: true, force: true });
});

const ledger = () => ledgerIn(spendingFiles(spendingFolder(configDir)));

const run = async (month?: string) => {
  const print = vi.fn<(line: string) => void>();
  const now = () => Date.UTC(2026, 11, 29);
  const code = await runSpendingCommand({ month }, { ledger: ledger(), now, print });

  return { code, said: print.mock.calls.map(([line]) => line) };
};

const call = (over: Partial<SpendEntry> = {}): SpendEntry => ({
  atMs: Date.UTC(2026, 11, 20),
  cribId: "crib-1",
  critterId: "burrow",
  critter: "burrow",
  agent: "claude",
  kind: "task",
  key: null,
  spent: { seconds: 720, tokens: 48_000, cost: { amount: 0.84, currency: "USD" } },
  ...over,
});

describe("punktown spending", () => {
  it("adds up this month's calls, and says where the cost went", async () => {
    await ledger().add(call());
    await ledger().add(
      call({
        kind: "ownTime",
        spent: { seconds: 5, tokens: 900, cost: { amount: 0.02, currency: "USD" } },
      }),
    );
    await ledger().add(call({ agent: "gemini", spent: { seconds: 60, tokens: 4000, cost: null } }));

    expect(await run()).toEqual({
      code: 0,
      said: [
        "What this computer's agents cost in December 2026",
        "  3 calls: 13 min, 53k tokens, and $0.86",
        "",
        "By agent",
        "  Claude  2 calls: 12 min, 49k tokens, and $0.86",
        "  Gemini  1 call: 1 min and 4k tokens",
        "",
        "By critter",
        "  burrow  3 calls: 13 min, 53k tokens, and $0.86",
        "",
        "By what it was for",
        "  Tasks                     2 calls: 13 min, 52k tokens, and $0.84",
        "  Their own time and chats  1 call: under a minute, 900 tokens, and $0.02",
        "",
        "1 call gave tokens but no price, so the money leaves them out.",
      ],
    });
  });

  it("looks back at another month, and says when nothing was spent", async () => {
    await ledger().add(call({ atMs: Date.UTC(2026, 10, 3) }));

    expect((await run("2026-11")).said[1]).toBe("  1 call: 12 min, 48k tokens, and $0.84");
    expect((await run()).said).toEqual(["No agent was called on this computer in December 2026."]);
  });

  it("loses no call when several runners write at once, and keeps them from anyone else", async () => {
    await Promise.all(Array.from({ length: 40 }, () => ledger().add(call())));

    expect(await ledger().read("2026-12")).toHaveLength(40);

    if (process.platform !== "win32") {
      const { mode } = await stat(join(spendingFolder(configDir), "2026-12.jsonl"));

      expect(mode & 0o777).toBe(0o600);
    }
  });
});
