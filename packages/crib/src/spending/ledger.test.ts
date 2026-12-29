import { describe, expect, it } from "vitest";

import {
  isMonth,
  type LedgerFiles,
  ledgerIn,
  monthOf,
  monthWords,
  type SpendEntry,
} from "./ledger";

const call = (over: Partial<SpendEntry> = {}): SpendEntry => ({
  atMs: Date.UTC(2026, 11, 29),
  cribId: "crib-1",
  critterId: "pip",
  critter: "Pip",
  agent: "claude",
  kind: "task",
  key: null,
  spent: { seconds: 60, tokens: 1200, cost: { amount: 0.4, currency: "USD" } },
  ...over,
});

/** Files that hold what's appended, as a folder does. */
const inMemory = (held: Record<string, string> = {}): LedgerFiles => ({
  append: async (month, line) => {
    held[month] = `${held[month] ?? ""}${line}\n`;
  },
  read: async (month) => held[month] ?? null,
});

describe("ledgerIn", () => {
  it("keeps each call in the month it ended", async () => {
    const ledger = ledgerIn(inMemory());
    const chat = call({
      kind: "ownTime",
      agent: null,
      spent: { seconds: 2, tokens: null, cost: null },
    });
    const later = call({ atMs: Date.UTC(2027, 0, 1) });

    await ledger.add(call());
    await ledger.add(chat);
    await ledger.add(later);

    expect(await ledger.read("2026-12")).toEqual([call(), chat]);
    expect(await ledger.read("2027-01")).toEqual([later]);
    expect(await ledger.read("2026-11")).toEqual([]);
  });

  it("remembers which key paid, and reads a line from before there were any", async () => {
    const paid = call({ key: { id: "work", name: "Work" } });
    const older = { ...call(), key: undefined };
    const ledger = ledgerIn(
      inMemory({ "2026-12": [JSON.stringify(older), JSON.stringify(paid), ""].join("\n") }),
    );

    expect(await ledger.read("2026-12")).toEqual([call(), paid]);
  });

  it("reads past a line that was cut short or isn't a call", async () => {
    const whole = JSON.stringify(call());
    const negative = JSON.stringify(call({ spent: { seconds: 1, tokens: -5, cost: null } }));
    const ledger = ledgerIn(
      inMemory({ "2026-12": [whole.slice(0, 40), "null", "{}", negative, whole, ""].join("\n") }),
    );

    expect(await ledger.read("2026-12")).toEqual([call()]);
  });
});

describe("months", () => {
  it("are the same for every runner, whatever its time zone", () => {
    expect(monthOf(Date.UTC(2026, 11, 31, 23, 59))).toBe("2026-12");
    expect(monthOf(Date.UTC(2027, 0, 1))).toBe("2027-01");
    expect(monthWords("2026-12")).toBe("December 2026");
  });

  it("only ever name a month", () => {
    expect(["2026-12", "2027-01"].every(isMonth)).toBe(true);
    expect(["2026-13", "2026-00", "2026-1", "../2026-12", "2026-12\n"].some(isMonth)).toBe(false);
  });
});
