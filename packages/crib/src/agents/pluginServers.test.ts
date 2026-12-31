// @vitest-environment node
import { describe, expect, it } from "vitest";

import { isRemote, pluginServers, usableServers } from "./pluginServers";

const plugin = (id: string, name: string, url = `https://${id}.example.com/mcp`) => ({
  id,
  name,
  url,
  piece: "letterbox" as const,
  addedAtMs: 0,
});

describe("pluginServers", () => {
  it("gives each plugin to the agent as a remote server by its address alone", () => {
    expect(pluginServers([plugin("linear", "Linear")])).toEqual([
      { type: "http", name: "Linear", url: "https://linear.example.com/mcp", headers: [] },
    ]);
  });

  it("numbers a plugin whose name is taken, so the agent can tell their tools apart", () => {
    const cribTools = { name: "punktown", command: "node", args: [], env: [] };
    const servers = pluginServers(
      [plugin("a", "Docs"), plugin("b", "Docs"), plugin("c", "punktown")],
      [cribTools],
    );

    expect(servers.map(({ name }) => name)).toEqual(["Docs", "Docs 2", "punktown 2"]);
    expect(servers.every(isRemote)).toBe(true);
    expect(isRemote(cribTools)).toBe(false);
  });
});

describe("usableServers", () => {
  it("keeps remote servers from an agent that can't connect to them", () => {
    const cribTools = { name: "punktown", command: "node", args: [], env: [] };
    const [linear] = pluginServers([plugin("linear", "Linear")]);

    expect(usableServers([cribTools, linear], { http: true })).toEqual({
      usable: [cribTools, linear],
      skipped: [],
    });
    expect(usableServers([cribTools, linear], undefined)).toEqual({
      usable: [cribTools],
      skipped: [linear],
    });
  });
});
