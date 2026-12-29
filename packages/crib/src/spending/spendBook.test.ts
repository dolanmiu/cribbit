import { describe, expect, it } from "vitest";

import type { SpendEntry } from "./ledger";
import { gapWords, spendBook } from "./spendBook";

const usd = (amount: number) => ({ amount, currency: "USD" });

const call = (over: Partial<SpendEntry>): SpendEntry => ({
  atMs: 0,
  cribId: "crib-1",
  critterId: "pip",
  critter: "Pip",
  agent: "claude",
  kind: "task",
  key: null,
  spent: { seconds: 60, tokens: 1000, cost: usd(1) },
  ...over,
});

describe("spendBook", () => {
  const book = spendBook([
    call({}),
    call({ kind: "ownTime", spent: { seconds: 5, tokens: 100, cost: usd(0.05) } }),
    call({
      critterId: "fern",
      critter: "Fern",
      spent: { seconds: 30, tokens: 9000, cost: usd(3) },
    }),
    call({ agent: "gemini", spent: { seconds: 90, tokens: 50_000, cost: null } }),
    call({ agent: null, critter: "Pippin", spent: { seconds: 1, tokens: null, cost: null } }),
  ]);

  it("splits the total each way, the dearest first", () => {
    expect(book.total).toMatchObject({ count: 5, tokens: 60_100, costs: [usd(4.05)] });
    expect(book.byAgent.map(({ name, total }) => [name, total.count])).toEqual([
      ["Claude", 3],
      ["Gemini", 1],
      ["Your own agent", 1],
    ]);
    expect(book.byKind.map(({ name }) => name)).toEqual(["Tasks", "Their own time and chats"]);
  });

  it("calls a critter by the last name it went by", () => {
    expect(book.byCritter.map(({ id, name }) => [id, name])).toEqual([
      ["fern", "Fern"],
      ["pip", "Pippin"],
    ]);
  });

  it("tells keys apart by more than their names, which someone may use again", () => {
    const paid = spendBook([
      call({ key: { id: "old", name: "Work" }, spent: { seconds: 1, tokens: 1, cost: usd(5) } }),
      call({ key: { id: "new", name: "Work" }, spent: { seconds: 1, tokens: 1, cost: usd(2) } }),
      call({}),
    ]);

    expect(paid.byKey.map(({ id, name }) => [id, name])).toEqual([
      ["old", "Work"],
      ["new", "Work"],
      ["none", "No key added here"],
    ]);
  });

  it("says what the total leaves out", () => {
    expect(gapWords(book)).toEqual([
      "1 call gave tokens but no price, so the money leaves them out.",
      "1 call said nothing of the cost.",
    ]);
    expect(gapWords(spendBook([call({})]))).toEqual([]);
  });
});
