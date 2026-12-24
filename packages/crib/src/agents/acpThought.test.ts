// @vitest-environment node
import type { SessionConfigOption } from "@agentclientprotocol/sdk";
import { describe, expect, it, vi } from "vitest";

import { runAcpTask } from "./acpTask";
import { fakeAgent, say, task } from "./acpTask.test-utils";

/** How hard an agent lets itself be told to think, as Claude's and Codex's put it. */
const effort = (id: string, currentValue: string, ...values: string[]): SessionConfigOption => ({
  id,
  name: "Effort",
  type: "select",
  category: "thought_level",
  currentValue,
  options: values.map((value) => ({ value, name: value })),
});

const model: SessionConfigOption = {
  id: "model",
  name: "Model",
  type: "select",
  category: "model",
  currentValue: "big",
  options: [{ value: "low", name: "Low" }],
};

const run = async (
  offered: readonly SessionConfigOption[],
  thinksLittle: boolean,
  onSet = vi.fn<(configId: string, value: unknown) => void>(),
) => {
  const agent = fakeAgent(
    async (client, sessionId) => {
      await say(client, sessionId, "I'll have a nap.");
      return "end_turn";
    },
    vi.fn(),
    { settings: { offered, onSet } },
  );

  return { outcome: await runAcpTask(agent, { ...task().given, thinksLittle }), onSet };
};

describe("runAcpTask: a task worth only a little thought", () => {
  it("has an agent think as little as it usefully can, by whichever name it gives that", async () => {
    const claude = await run([model, effort("effort", "default", "default", "low", "max")], true);
    const other = await run([effort("reasoning_effort", "high", "minimal", "high")], true);

    expect(claude.onSet.mock.calls).toEqual([["effort", "low"]]);
    expect(other.onSet.mock.calls).toEqual([["reasoning_effort", "minimal"]]);
  });

  it("leaves it be for any other task, and where there's nothing to change", async () => {
    const levels = effort("effort", "default", "default", "low");

    for (const { onSet } of [
      await run([levels], false),
      await run([effort("effort", "low", "low", "high")], true),
      await run([effort("effort", "high", "high", "max")], true),
      await run([model], true),
    ]) {
      expect(onSet).not.toHaveBeenCalled();
    }
  });

  it("does the task all the same when the agent won't be told", async () => {
    const { outcome } = await run(
      [effort("effort", "high", "low", "high")],
      true,
      vi.fn(() => {
        throw new Error("Not on this plan");
      }),
    );

    expect(outcome).toMatchObject({ ok: true, said: "I'll have a nap." });
  });
});
