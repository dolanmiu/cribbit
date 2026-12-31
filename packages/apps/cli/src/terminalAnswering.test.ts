// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentOutcome, AgentTask } from "@punktown/crib/agents";
import { createConsultStore } from "@punktown/crib/firestore";
import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";

import type { TerminalStep } from "./terminalSession";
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

describe("a terminal whose critter is asked something", () => {
  it("has its agent answer, with nothing in reach, even while kept out of chats", async () => {
    joinSampleCrib();
    const runAgent = vi.fn<(launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>>(
      async () => ({ ok: true, summary: "In March.", said: "In March." }),
    );
    const { last } = start(
      fakeServices(account, {
        agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
        runAgent,
      }).services,
    );

    await settle();
    await createConsultStore(db).ask("crib-1", "pip-uid", {
      askId: "ask-1",
      from: "pip",
      to: checkout.home,
      question: "When is the boiler due?",
    });
    await vi.waitFor(() =>
      expect(firestore.docs.get("cribs/crib-1/consults/pip")).toMatchObject({
        answer: "In March.",
        over: true,
      }),
    );
    await settle();

    expect(runAgent).toHaveBeenCalledExactlyOnceWith(
      ["claude-acp"],
      expect.objectContaining({
        prompt: expect.stringContaining("When is the boiler due?"),
        cwd: "/tmp/chat",
        mcpServers: [],
      }),
    );
    expect((last() as Extract<TerminalStep, { kind: "running" }>).crew[0].work.activity).toContain(
      "Told Pip: In March.",
    );
  });
});
