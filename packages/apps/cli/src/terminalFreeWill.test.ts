// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentOutcome, AgentTask } from "@punktown/crib/agents";
import { createFreeWillStore } from "@punktown/crib/firestore";
import type { SpendLedger } from "@punktown/crib/spending";
import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";
import { freeWillSettings } from "@punktown/models";

import {
  account,
  checkout,
  fakeServices,
  joinSampleCrib,
  settle,
  start,
  stopStarted,
} from "./terminalSession.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("@punktown/crib/testing/fakeFirestore")).firestore.module,
);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(firestore.stampedAt + 1_000);
});

afterEach(async () => {
  await stopStarted();
  resetFirestore();
  vi.useRealTimers();
});

const path = `cribs/crib-1/freeWills/${checkout.home}`;
const limit = (dailyLimit: number) =>
  createFreeWillStore(db).change("crib-1", account.uid, checkout.home, {
    kind: "limit",
    dailyLimit,
  });

describe("a terminal whose critter has nothing to do", () => {
  it("has its agent pick from what there is, by its place in the list, and sends it there", async () => {
    joinSampleCrib();
    firestore.docs.set("cribs/crib-1/furniture/tv-1", {
      kind: "tv",
      at: { x: 0, z: 0 },
      rotation: 0,
      builtBy: account.uid,
    });

    const runAgent = vi.fn<(launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>>(
      async (_launch, { prompt }) => {
        const choice = /(\d+)\. Watching the television/u.exec(prompt)?.[1];
        const said = JSON.stringify({ choice: Number(choice), thought: "Feet up." });

        const cost = { amount: 0.01, currency: "USD" };

        return { ok: true, summary: said, said, spent: { tokens: 300, cost } };
      },
    );
    const add = vi.fn<SpendLedger["add"]>(async () => {});

    start(
      fakeServices(account, {
        agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
        runAgent,
        spending: { add },
      }).services,
    );
    await settle();
    expect(runAgent).not.toHaveBeenCalled();

    vi.setSystemTime(Date.now() + freeWillSettings.idleForSeconds * 1000);
    // Anything that stirs has it look again.
    await limit(10);

    await vi.waitFor(() =>
      expect(firestore.docs.get(path)).toMatchObject({
        calls: 1,
        lately: [{ did: "Watching the television", thought: "Feet up." }],
      }),
    );
    expect(firestore.docs.get(`cribs/crib-1/orders/${checkout.home}`)).toMatchObject({
      furnitureId: "tv-1",
      errand: "fun",
      givenBy: account.uid,
    });
    expect(runAgent).toHaveBeenCalledExactlyOnceWith(
      ["claude-acp"],
      expect.objectContaining({
        cwd: "/tmp/chat",
        mcpServers: [],
        villageToolsOnly: true,
        thinksLittle: true,
      }),
    );
    // Nobody asked for it by name, so what it cost is written down with the rest.
    expect(add).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        critterId: checkout.home,
        kind: "ownTime",
        spent: expect.objectContaining({ tokens: 300, cost: { amount: 0.01, currency: "USD" } }),
      }),
    );
  });
});
