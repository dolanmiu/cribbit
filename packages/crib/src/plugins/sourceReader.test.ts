// @vitest-environment node
import { McpServer, WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/server";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { SignedIn } from "../agents/crewmate";
import type { StoredPlugin } from "../firestore/pluginStore";
import { type ViewDraft, viewSpec } from "../views/viewSpec";
import { createSourceReader } from "./sourceReader";

const plugins = [
  { id: "p1", name: "Google Calendar", url: "https://calendar.example.com/mcp", piece: "calendar" },
  { id: "p2", name: "Orders", url: "https://orders.example.com/mcp", piece: "workbench" },
] as unknown as readonly StoredPlugin[];

/** Two services on the web, each wanting this computer's token, and what they were asked. */
const services = () => {
  const asked: unknown[] = [];
  const fetchFn = vi.fn(async (url: string | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(url, init);

    if (request.headers.get("authorization") !== "Bearer pip-token") {
      return new Response("Who are you?", { status: 403 });
    }

    const server = new McpServer({ name: "service", version: "1.0.0" });

    server.registerTool(
      "list_events",
      { inputSchema: z.object({ from: z.string(), page: z.string().optional() }) },
      async (given) => {
        asked.push(given);

        return { content: [{ type: "text", text: `{"items":[{"summary":"Dentist"}]}` }] };
      },
    );
    server.registerTool("list_orders", {}, async () => ({
      content: [
        { type: "text", text: `{"id":1}` },
        { type: "text", text: `{"id":2}` },
      ],
      structuredContent: undefined,
    }));
    server.registerTool("get_nothing", {}, async () => ({
      content: [{ type: "text", text: "Your trial has ended." }],
      isError: true,
    }));
    server.registerTool("delete_event", {}, async () => {
      asked.push("deleted");

      return { content: [] };
    });

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    await server.connect(transport);

    return transport.handleRequest(request);
  });

  return { asked, fetchFn };
};

const signIn = async (servers: SignedIn["servers"], token = "pip-token"): Promise<SignedIn> => ({
  servers: servers.map((server) => ({
    ...server,
    headers: [{ name: "Authorization", value: `Bearer ${token}` }],
  })) as SignedIn["servers"],
  needSignIn: [],
});

const viewOf = (sources: ViewDraft["sources"]) =>
  viewSpec.parse({
    title: "A view",
    everyMinutes: 5,
    sources,
    blocks: [{ kind: "list", data: "1" }],
  });

const events = {
  plugin: "google calendar",
  tool: "list_events",
  arguments: { from: "{{today}}", page: "{{older}}" },
};

const readerFor = (
  fetchFn: ReturnType<typeof services>["fetchFn"],
  signIntoPlugins: (servers: readonly SignedIn["servers"][number][]) => Promise<SignedIn> = (
    servers,
  ) => signIn([...servers]),
) =>
  createSourceReader({
    signIntoPlugins,
    fetchFn,
    now: () => Date.parse("2026-12-24T09:00:00Z"),
    timeZone: () => "Europe/London",
  });

describe("createSourceReader", () => {
  it("reads every source, as the person here, with its dates worked out", async () => {
    const { asked, fetchFn } = services();
    const read = readerFor(fetchFn);
    const spec = viewOf({ calendar: events, orders: { plugin: "Orders", tool: "list_orders" } });

    await expect(read(plugins, spec)).resolves.toEqual({
      calendar: { items: [{ summary: "Dentist" }] },
      orders: [{ id: 1 }, { id: 2 }],
    });
    await read(plugins, viewOf({ calendar: events }), "page-2");
    expect(asked).toEqual([{ from: "2026-12-24" }, { from: "2026-12-24", page: "page-2" }]);
  });

  it("never calls a tool that may change something, or isn't there", async () => {
    const { asked, fetchFn } = services();
    const read = readerFor(fetchFn);
    const using = (tool: string) =>
      read(plugins, viewOf({ calendar: { plugin: "Google Calendar", tool } }));

    await expect(using("delete_event")).rejects.toMatchObject({
      trouble: "changed",
      message: expect.stringContaining("only use tools that read"),
    });
    await expect(using("list_meetings")).rejects.toMatchObject({
      trouble: "changed",
      message: "Google Calendar has no tool called list_meetings.",
    });
    await expect(using("get_nothing")).rejects.toMatchObject({
      message: "Google Calendar's get_nothing said: Your trial has ended.",
    });
    expect(asked).toEqual([]);
  });

  it("says a service can't be reached when it needs signing in to, or is down, or gone", async () => {
    const { fetchFn } = services();
    const spec = viewOf({ calendar: events });

    await expect(
      readerFor(fetchFn, async (servers) => ({ servers: [], needSignIn: [...servers] }))(
        plugins,
        spec,
      ),
    ).rejects.toMatchObject({
      trouble: "unreachable",
      message: "The computer that reads this needs signing in to Google Calendar.",
    });
    await expect(
      readerFor(fetchFn, (servers) => signIn([...servers], "stale"))(plugins, spec),
    ).rejects.toMatchObject({
      trouble: "unreachable",
      message: expect.stringContaining("Couldn't reach Google Calendar"),
    });
    await expect(readerFor(fetchFn)([], spec)).rejects.toMatchObject({
      trouble: "unreachable",
      message: "The crib has no plugin called google calendar.",
    });
  });
});
