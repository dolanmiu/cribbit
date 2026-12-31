import { describe, expect, it } from "vitest";

import { agentFor, type ChosenAgent, knownAgents } from "./knownAgents";

const checkouts: ChosenAgent = {
  kind: "chosen",
  label: "my-agent --acp",
  launch: ["my-agent", "--acp"],
};

describe("agentFor", () => {
  it("runs a task with the agent it asks for", () => {
    const codex = knownAgents.find(({ id }) => id === "codex");

    expect(agentFor({ agent: "codex" }, checkouts)).toEqual({
      kind: "chosen",
      label: "Codex",
      launch: codex?.launch,
      asked: true,
    });
  });

  it("leaves a task that asks for none, or for one it doesn't know, to the checkout's agent", () => {
    expect(agentFor({ agent: null }, checkouts)).toEqual({ ...checkouts, asked: false });
    expect(agentFor({ agent: "from-a-newer-punktown" }, checkouts)).toEqual({
      ...checkouts,
      asked: false,
    });
  });
});
