// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentOutcome, AgentTask } from "@cribbit/crib/agents";
import { createFreeWillStore } from "@cribbit/crib/firestore";
import { db, firestore, resetFirestore } from "@cribbit/crib/testing/fakeFirestore";
import { freeWillSettings } from "@cribbit/models";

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
  async () => (await import("@cribbit/crib/testing/fakeFirestore")).firestore.module,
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

        return { ok: true, summary: said, said };
      },
    );

    start(
      fakeServices(account, {
        agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
        runAgent,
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
  });
});
