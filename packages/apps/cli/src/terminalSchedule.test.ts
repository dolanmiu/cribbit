// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentOutcome, AgentTask } from "@punktown/crib/agents";
import { createScheduleStore } from "@punktown/crib/firestore";
import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";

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

const path = `cribs/crib-1/schedules/${checkout.home}`;

describe("a terminal whose critter is given a schedule", () => {
  it("has its agent work the times out, then do the work as each comes", async () => {
    joinSampleCrib();
    const reply = JSON.stringify({
      shifts: [
        {
          days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
          times: ["08:00"],
          task: "Say what's on today",
        },
      ],
    });
    const runAgent = vi.fn<(launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>>(
      async () => ({ ok: true, summary: reply, said: reply }),
    );

    start(
      fakeServices(account, {
        agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
        runAgent,
      }).services,
    );
    await settle();
    await createScheduleStore(db).change("crib-1", account.uid, checkout.home, {
      kind: "ask",
      id: "ask-1",
      text: "Every day at 8, say what's on",
      timeZone: "UTC",
    });
    await vi.waitFor(() => expect(firestore.docs.get(path)).toMatchObject({ ask: null }));

    // The next time anything stirs after eight the next morning, it's time for work.
    vi.setSystemTime(Date.parse("1970-01-01T08:00:01Z"));
    await createScheduleStore(db).change("crib-1", account.uid, checkout.home, {
      kind: "ask",
      id: "ask-2",
      text: "Keep it as it is",
      timeZone: "UTC",
    });
    await vi.waitFor(() =>
      expect(
        [...firestore.docs.values()].filter(({ title }) => title === "Say what's on today"),
      ).toMatchObject([{ critterId: checkout.home, createdBy: account.uid }]),
    );
  });
});
