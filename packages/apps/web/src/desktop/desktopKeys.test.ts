import type { invoke } from "@tauri-apps/api/core";
import { describe, expect, it, vi } from "vitest";

import type { AgentKey } from "@punktown/crib/keys";

import { desktopKeys } from "./desktopKeys";

const work: AgentKey = { id: "work", name: "Work", agent: "claude", quota: null };

describe("desktopKeys", () => {
  it("lists the keys the Rust side keeps, and hands it a new one's secret", async () => {
    const call = vi.fn(async (command: string) => (command === "list_agent_keys" ? [work] : null));
    const keys = desktopKeys(call as unknown as typeof invoke);

    expect(await keys.list()).toEqual([work]);
    await keys.save([work], { work: "sk-1" });
    await keys.save([]);

    expect(call.mock.calls).toEqual([
      ["list_agent_keys"],
      ["save_agent_keys", { keys: [work], secrets: { work: "sk-1" } }],
      ["save_agent_keys", { keys: [], secrets: {} }],
    ]);
  });

  it("refuses a list it can't read", async () => {
    const call = vi.fn(async () => [{ id: "work" }]);

    await expect(desktopKeys(call as unknown as typeof invoke).list()).rejects.toThrow(
      "can't be read",
    );
  });
});
