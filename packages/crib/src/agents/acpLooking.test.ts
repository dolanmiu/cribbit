// @vitest-environment node
import type { SessionModeState, ToolKind } from "@agentclientprotocol/sdk";
import { describe, expect, it, vi } from "vitest";

import { runAcpTask } from "./acpTask";
import { fakeAgent, permissionOptions, requestPermission, task } from "./acpTask.test-utils";

/** An agent that asks to take one step of `kind`, and what was chosen for it. */
const asking = (title: string, kind: ToolKind) => {
  const chosen: unknown[] = [];
  const agent = fakeAgent(async (client, sessionId) => {
    const { outcome } = await requestPermission(client, {
      sessionId,
      toolCall: { toolCallId: "t1", title, kind },
      options: permissionOptions,
    });
    chosen.push(outcome);
    return "end_turn";
  });

  return { agent, chosen };
};

const modes = (...ids: string[]): SessionModeState => ({
  currentModeId: "auto",
  availableModes: ["auto", ...ids].map((id) => ({ id, name: id })),
});

describe("runAcpTask: a task that only looks", () => {
  it.each([
    ["Edit src/clock.ts", "edit"],
    ["Delete the cache", "delete"],
    ["Move the docs", "move"],
    ["Run npm install", "execute"],
  ] as const)("refuses to %s without asking anyone", async (title, kind) => {
    const { given, ask, reported } = task("always");
    const { agent, chosen } = asking(title, kind);

    await runAcpTask(agent, { ...given, onlyLooks: true });

    expect(ask).not.toHaveBeenCalled();
    expect(chosen).toEqual([{ outcome: "selected", optionId: "no" }]);
    expect(reported).toContain(`Not allowed, only looking: ${title}`);
  });

  it("still asks the person about steps that only look, or that don't say", async () => {
    const { given, ask } = task("once");
    const fetching = asking("Fetch the changelog", "fetch");
    const other = asking("Use a plugin", "other");

    await runAcpTask(fetching.agent, { ...given, onlyLooks: true });
    await runAcpTask(other.agent, { ...given, onlyLooks: true });

    expect(ask).toHaveBeenCalledTimes(2);
    expect([...fetching.chosen, ...other.chosen]).toEqual([
      { outcome: "selected", optionId: "yes" },
      { outcome: "selected", optionId: "yes" },
    ]);
  });

  it("puts an agent into its own mode for changing nothing, where it has one", async () => {
    const onSet = vi.fn();
    const { given } = task();
    const run = (offered: SessionModeState, onlyLooks: boolean) =>
      runAcpTask(
        fakeAgent(async () => "end_turn", vi.fn(), { modes: { offered, onSet } }),
        { ...given, onlyLooks },
      );

    await run(modes("read-only", "full-access"), true);
    await run(modes("read-only"), false);
    await run(modes("plan"), true);

    expect(onSet.mock.calls).toEqual([["read-only"]]);
  });
});
