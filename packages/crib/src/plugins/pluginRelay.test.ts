// @vitest-environment node
import { McpServer, WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/server";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { connectAgent, errandsAtOnce } from "../tools/agentClient.test-utils";
import type { HostableServer, HostTools } from "../tools/toolsBridge";
import { createPluginRelay, type PlacedPlugin } from "./pluginRelay";

/** A calendar service somewhere on the web, which wants its token. */
const calendarService = () => {
  const listed = vi.fn(async (day: string) => `Lunch on ${day}`);
  const fetchFn = vi.fn(async (url: string | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(url, init);

    if (request.headers.get("authorization") !== "Bearer pip-token") {
      return new Response("Who are you?", { status: 403 });
    }

    const server = new McpServer(
      { name: "calendar", version: "1.0.0" },
      { instructions: "Days are written YYYY-MM-DD." },
    );

    server.registerTool(
      "list_events",
      { description: "Lists a day's events", inputSchema: z.object({ day: z.string() }) },
      async ({ day }) => ({ content: [{ type: "text", text: await listed(day) }] }),
    );
    server.registerTool("add_event", { title: "Add an event" }, async () => ({
      content: [{ type: "text", text: "Your calendar is read-only." }],
      isError: true,
    }));

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    await server.connect(transport);

    return transport.handleRequest(request);
  });

  return { fetchFn, listed };
};

const plugin = (name: string, token = "pip-token"): PlacedPlugin => ({
  server: {
    type: "http",
    name,
    url: "https://calendar.example.com/mcp",
    headers: [{ name: "Authorization", value: `Bearer ${token}` }],
  },
  piece: "calendar",
});

/** Hosts tools as a runner would, keeping each server for the test to connect to as an agent. */
const hosting = () => {
  const made = new Map<string, () => HostableServer>();
  const stop = vi.fn(async () => {});
  const host = vi.fn<HostTools>(async (name, makeServer) => {
    made.set(name, makeServer);

    return { servers: [{ name, command: "node", args: [], env: [] }], stop };
  });

  return { host, stop, connect: (name: string) => connectAgent(made.get(name)!() as McpServer) };
};

describe("createPluginRelay", () => {
  it("passes a plugin's tools on, each used once the critter is where they belong", async () => {
    const { fetchFn, listed } = calendarService();
    const { host, stop, connect } = hosting();
    const { errands, went } = errandsAtOnce();
    const relay = await createPluginRelay({ host, fetchFn })([plugin("Google Calendar")], errands);

    // The agent is given this computer's own server for it, and never its token.
    expect(relay.servers).toEqual([
      { name: "Google Calendar", command: "node", args: [], env: [] },
    ]);
    expect(relay.problems).toEqual([]);

    const agent = await connect("Google Calendar");
    const { tools } = (await agent.request("tools/list", {})).result;

    expect(tools?.map(({ name }) => name)).toEqual(["list_events", "add_event"]);
    expect(went).toEqual([]);

    listed.mockImplementation(async (day) => {
      expect(went).toHaveLength(1);
      return `Lunch on ${day}`;
    });

    const events = await agent.call("list_events", { day: "2027-01-04" });

    expect(events.content[0].text).toBe("Lunch on 2027-01-04");
    // What the household sees says which tool, and nothing of what it was given.
    expect(went).toEqual([{ tool: "Google Calendar: List events", to: { kind: "calendar" } }]);

    await relay.stop();
    expect(stop).toHaveBeenCalled();
  });

  it("has the critter say why a plugin's tool didn't work, and the agent hear it too", async () => {
    const { fetchFn } = calendarService();
    const { host, connect } = hosting();
    const { errands, went, problems } = errandsAtOnce();

    await createPluginRelay({ host, fetchFn })([plugin("Google Calendar")], errands);

    const agent = await connect("Google Calendar");
    const added = await agent.call("add_event");

    expect(added).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "Your calendar is read-only." }],
    });
    expect(went[0].tool).toBe("Google Calendar: Add an event");
    expect(problems).toEqual(["Your calendar is read-only."]);
  });

  it("leaves out a plugin that can't be reached, saying so, and passes on the rest", async () => {
    const { fetchFn } = calendarService();
    const { host } = hosting();
    const { errands } = errandsAtOnce();
    const relay = await createPluginRelay({ host, fetchFn })(
      [plugin("Old Calendar", "expired"), plugin("Google Calendar")],
      errands,
    );

    expect(relay.servers.map(({ name }) => name)).toEqual(["Google Calendar"]);
    expect(relay.problems).toEqual([expect.stringMatching(/^Couldn't reach Old Calendar, so/)]);
  });
});
