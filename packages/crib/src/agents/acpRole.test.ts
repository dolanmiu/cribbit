// @vitest-environment node
import type { AgentCapabilities, ToolKind } from "@agentclientprotocol/sdk";
import { describe, expect, it, vi } from "vitest";

import { runAcpTask } from "./acpTask";
import {
  fakeAgent,
  permissionOptions,
  requestPermission,
  type SessionSetup,
  task,
} from "./acpTask.test-utils";
import type { AgentTask } from "./agentTask";

const role = "You look after the calendar.";
const appends: AgentCapabilities = { sessionCapabilities: { systemPrompt: {} } };
const overrides: AgentCapabilities = {
  sessionCapabilities: { systemPrompt: { mode: { override: {} } }, resume: {} },
};

/** Runs a task with an agent of `capabilities`, and says how its session opened and what it was asked. */
const opened = async (capabilities: AgentCapabilities | undefined, asked: Partial<AgentTask>) => {
  const opens: (readonly [string, SessionSetup])[] = [];
  const prompts: string[] = [];
  const agent = fakeAgent(
    async (_client, _sessionId, _signal, prompt) => {
      prompts.push(prompt);
      return "end_turn";
    },
    vi.fn(),
    { capabilities, onOpen: (by, setup) => opens.push([by, setup]) },
  );

  await runAcpTask(agent, { ...task().given, ...asked });

  return { opens, prompts };
};

const systemPrompt = (mode: string) => ({ mode, content: [{ type: "text", text: role }] });

describe("runAcpTask: being who its critter is", () => {
  it("gives the role as a system prompt, beside the agent's own where it has its own tools", async () => {
    const { opens, prompts } = await opened(overrides, { role });

    expect(opens).toEqual([
      ["new", expect.objectContaining({ systemPrompt: systemPrompt("append") })],
    ]);
    expect(opens[0][1]._meta).toBeUndefined();
    expect(prompts).toEqual(["Fix the flaky test"]);
  });

  it("puts it in place of the agent's own at a writing desk, where the agent allows that", async () => {
    const allowed = await opened(overrides, { role, villageToolsOnly: true });
    const not = await opened(appends, { role, villageToolsOnly: true });

    expect(allowed.opens[0][1].systemPrompt).toEqual(systemPrompt("override"));
    expect(not.opens[0][1].systemPrompt).toEqual(systemPrompt("append"));
  });

  it("tells an agent that takes no system prompt at the head of its task", async () => {
    const { opens, prompts } = await opened(undefined, { role });

    expect(opens[0][1].systemPrompt).toBeUndefined();
    expect(prompts).toEqual([`${role}\n\nFix the flaky test`]);
  });

  it("says who it is again as it picks an earlier conversation up", async () => {
    const { opens, prompts } = await opened(overrides, {
      role,
      resume: { sessionId: "earlier", prompt: "Cover Windows too", spentBefore: null },
    });

    expect(opens).toEqual([
      ["resume", expect.objectContaining({ systemPrompt: systemPrompt("append") })],
    ]);
    expect(prompts).toEqual(["Cover Windows too"]);
  });

  it("leaves an agent nobody has described as it comes", async () => {
    const { opens, prompts } = await opened(overrides, {});

    expect(opens[0][1].systemPrompt).toBeUndefined();
    expect(opens[0][1]._meta).toBeUndefined();
    expect(prompts).toEqual(["Fix the flaky test"]);
  });

  it("has Claude leave its own tools, and its person's own servers, off at a writing desk", async () => {
    const { opens } = await opened(overrides, { villageToolsOnly: true });

    expect(opens[0][1]._meta).toEqual({
      claudeCode: { options: { tools: [], strictMcpConfig: true } },
    });
  });

  it("refuses an agent its own steps at a writing desk, and asks about the village's tools", async () => {
    const { given, ask, reported } = task("once");
    const chosen: unknown[] = [];
    const agent = fakeAgent(async (client, sessionId) => {
      const wants = (title: string, kind?: ToolKind) =>
        requestPermission(client, {
          sessionId,
          toolCall: { toolCallId: title, title, kind },
          options: permissionOptions,
        }).then(({ outcome }) => chosen.push(outcome));

      await wants("Run rm -rf build", "execute");
      await wants("Add an event");
      return "end_turn";
    });

    await runAcpTask(agent, { ...given, villageToolsOnly: true });

    expect(chosen).toEqual([
      { outcome: "selected", optionId: "no" },
      { outcome: "selected", optionId: "yes" },
    ]);
    expect(ask).toHaveBeenCalledOnce();
    expect(reported).toContain("Not allowed, at a writing desk: Run rm -rf build");
  });
});
