// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { knownAgents } from "./knownAgents";
import { claude, cribWith, startRunner, stopStarted } from "./taskRunner.test-utils";

afterEach(stopStarted);

const launchOf = (id: string) => knownAgents.find((agent) => agent.id === id)?.launch;

describe("the agent each task asks for", () => {
  it("starts the agent a task asks for, and the checkout's for the rest", async () => {
    const { taskRunner, runs, latest } = startRunner();

    taskRunner.look(
      cribWith([
        { id: "rename", title: "Rename a variable", state: "queued", order: 0, agent: "qwen" },
        { id: "tidy", title: "Tidy the README", state: "queued", order: 1 },
      ]),
    );

    expect(runs[0].launch).toEqual(launchOf("qwen"));
    expect(latest()?.activity.at(-1)).toBe("Started with Qwen Code: Rename a variable");

    runs[0].finish({ ok: true, summary: "Renamed it." });
    taskRunner.look(
      cribWith([
        { id: "rename", title: "Rename a variable", state: "done", order: 0, agent: "qwen" },
        { id: "tidy", title: "Tidy the README", state: "queued", order: 1 },
      ]),
    );
    await vi.waitFor(() => expect(runs).toHaveLength(2));

    expect(runs[1].launch).toEqual(claude.kind === "chosen" ? claude.launch : []);
    expect(latest()?.activity.at(-1)).toBe("Started: Tidy the README");
  });
});
