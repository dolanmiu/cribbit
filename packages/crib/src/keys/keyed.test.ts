import { describe, expect, it, vi } from "vitest";

import type { AgentOutcome } from "../agents/agentTask";
import { knownAgents } from "../agents/knownAgents";
import { onlyTalk } from "../agents/onlyTalk";
import type { RunAgent } from "../spending/metered";
import { keyed } from "./keyed";
import type { KeyChoice, KeyRing } from "./keyRing";
import { keyWith } from "./keys.test-utils";

const { launch } = knownAgents[0];
const outcome: AgentOutcome = { ok: true, summary: "Morning!" };

const talk = () =>
  onlyTalk({ prompt: "Morning!", cwd: "/tmp", signal: new AbortController().signal });

const keyedBy = (choice: KeyChoice, warning: KeyRing["warning"] = async () => null) => {
  const runAgent = vi.fn<RunAgent>(async () => outcome);
  const choose = vi.fn<KeyRing["choose"]>(async () => choice);
  const tell = vi.fn();

  return { runAgent, choose, tell, run: keyed(runAgent, { choose, warning }, tell) };
};

describe("keyed", () => {
  it("gives a small call whichever key is next", async () => {
    const { run, runAgent } = keyedBy({ kind: "key", key: keyWith() });

    expect(await run(launch, talk())).toBe(outcome);
    expect(runAgent).toHaveBeenCalledExactlyOnceWith(
      launch,
      expect.objectContaining({ key: keyWith() }),
    );
  });

  it("doesn't start the agent once its keys are spent", async () => {
    const { run, runAgent } = keyedBy({ kind: "spent", why: "“Work” has used its quota." });

    expect(await run(launch, talk())).toEqual({ ok: false, summary: "“Work” has used its quota." });
    expect(runAgent).not.toHaveBeenCalled();
  });

  it("keeps to the key a task was given as it left the queue", async () => {
    const { run, runAgent, choose } = keyedBy({ kind: "spent", why: "Spent since." });

    await run(launch, { ...talk(), key: keyWith() });
    await run(launch, { ...talk(), key: null });

    expect(choose).not.toHaveBeenCalled();
    expect(runAgent.mock.calls.map(([, { key }]) => key)).toEqual([keyWith(), null]);
  });

  it("tells the person of a key near its quota once the call is done", async () => {
    const { run, tell } = keyedBy(
      { kind: "key", key: keyWith() },
      async () => "“Work” is nearly out.",
    );

    await run(launch, talk());
    expect(tell).toHaveBeenCalledExactlyOnceWith("“Work” is nearly out.");
  });

  it("hands the outcome on even when it can't tell how the key stands", async () => {
    const { run, tell } = keyedBy({ kind: "key", key: keyWith() }, async () => {
      throw new Error("denied");
    });

    expect(await run(launch, talk())).toBe(outcome);
    expect(tell).not.toHaveBeenCalled();
  });
});
