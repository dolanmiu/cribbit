import { describe, expect, it, vi } from "vitest";

import type { AgentOutcome } from "../agents/agentTask";
import { knownAgents } from "../agents/knownAgents";
import { onlyTalk } from "../agents/onlyTalk";
import { keyWith } from "../keys/keys.test-utils";
import type { SpendLedger } from "./ledger";
import { metered } from "./metered";

const talk = () =>
  onlyTalk({ prompt: "Morning!", cwd: "/tmp", signal: new AbortController().signal });

const meter = (outcome: AgentOutcome, add = vi.fn<SpendLedger["add"]>(async () => {})) => {
  const onProblem = vi.fn();
  const run = metered(async () => outcome, "ownTime", {
    ledger: { add },
    cribId: "crib-1",
    critterId: "pip",
    critter: () => "Pip",
    onProblem,
  });

  return { add, onProblem, run };
};

describe("metered", () => {
  it("writes a call down before handing its outcome on", async () => {
    const outcome: AgentOutcome = {
      ok: true,
      summary: "Morning, Fern!",
      spent: { tokens: 300, cost: { amount: 0.01, currency: "USD" } },
    };
    const { add, run } = meter(outcome);

    expect(await run(knownAgents[0].launch, talk())).toBe(outcome);
    expect(add).toHaveBeenCalledExactlyOnceWith({
      atMs: expect.any(Number),
      cribId: "crib-1",
      critterId: "pip",
      critter: "Pip",
      agent: "claude",
      kind: "ownTime",
      key: null,
      spent: { seconds: 0, tokens: 300, cost: { amount: 0.01, currency: "USD" } },
    });
  });

  it("says which key paid, by the name it had then", async () => {
    const { add, run } = meter({ ok: true, summary: "Done." });

    await run(knownAgents[0].launch, { ...talk(), key: keyWith() });
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ key: { id: "work", name: "Work" } }),
    );
  });

  it("counts a call that never said what it cost, by an agent of the person's own", async () => {
    const { add, run } = meter({ ok: false, summary: "The agent stopped unexpectedly." });

    await run(["my-agent", "--token", "hush"], talk());

    // The command could hold a secret, so none of it is written down.
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ agent: null, spent: { seconds: 0, tokens: null, cost: null } }),
    );
  });

  it("carries on with the work when the ledger can't be written", async () => {
    const full = new Error("no space left");
    const outcome: AgentOutcome = { ok: true, summary: "Done." };
    const { onProblem, run } = meter(
      outcome,
      vi.fn<SpendLedger["add"]>(() => Promise.reject(full)),
    );

    expect(await run(["my-agent"], talk())).toBe(outcome);
    expect(onProblem).toHaveBeenCalledExactlyOnceWith(full);
  });
});
