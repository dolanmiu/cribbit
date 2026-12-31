import { describe, expect, it, vi } from "vitest";

import type { StoredPlugin } from "@punktown/crib/firestore";
import type { PluginLogin } from "@punktown/crib/plugins";

import { type PluginsCommandServices, runPluginsCommand } from "./pluginsCommand";

const plugin = (id: string, name: string, url: string): StoredPlugin => ({
  id,
  name,
  url,
  piece: "letterbox",
  addedAtMs: 1,
});
const notion = plugin("p1", "Notion", "https://mcp.notion.com/mcp");
const linear = plugin("p2", "Linear", "https://mcp.linear.app/mcp");
const open = plugin("p3", "Docs", "https://docs.example.com/mcp");

/** The plugins command over `plugins`, this computer signed in to those in `signedIn`. */
const services = (plugins: PluginsCommandServices["plugins"], signedIn: readonly string[] = []) => {
  const printed: string[] = [];
  const held = new Map<string, PluginLogin>(
    signedIn.map((url) => [url, { tokens: { access_token: "a", token_type: "Bearer" } }]),
  );

  return {
    printed,
    held,
    services: {
      plugins,
      logins: {
        read: async (url: string) => held.get(url) ?? {},
        update: vi.fn(),
        forget: async (url: string) => {
          held.delete(url);
        },
        forgetAll: vi.fn(),
      },
      needsSignIn: async (url: string) => url !== open.url,
      signIn: vi.fn(async (_url: string, show: (page: string) => void) => show("https://auth/x")),
      openInBrowser: vi.fn(),
      print: (line: string) => printed.push(line),
    } satisfies PluginsCommandServices,
  };
};

describe("runPluginsCommand", () => {
  it("lists the town's plugins with which need signing in on this computer", async () => {
    const { services: given, printed } = services(async () => [notion, linear, open], [linear.url]);

    expect(await runPluginsCommand({ action: "list" }, given)).toBe(0);
    expect(printed).toEqual([
      'Notion  https://mcp.notion.com/mcp  needs signing in: punktown plugins sign-in "Notion"',
      "Linear  https://mcp.linear.app/mcp  signed in on this computer",
      "Docs  https://docs.example.com/mcp  needs no sign-in",
    ]);
  });

  it("signs in to a plugin by its name, sending the person to its sign-in page", async () => {
    const { services: given, printed } = services(async () => [notion]);

    expect(await runPluginsCommand({ action: "signIn", plugin: "notion" }, given)).toBe(0);
    expect(given.signIn).toHaveBeenCalledWith(notion.url, expect.any(Function));
    expect(given.openInBrowser).toHaveBeenCalledWith("https://auth/x");
    expect(printed).toEqual([
      "Sign in to Notion in your browser. If it doesn't open, go to:",
      "https://auth/x",
      "Signed in to Notion. Agents on this computer use it from their next task.",
    ]);
  });

  it("signs out of one, and says why when there's nothing to act on", async () => {
    const { services: given, printed, held } = services(async () => [notion], [notion.url]);

    expect(await runPluginsCommand({ action: "signOut", plugin: notion.url }, given)).toBe(0);
    expect(held.has(notion.url)).toBe(false);
    expect(await runPluginsCommand({ action: "signIn", plugin: "Figma" }, given)).toBe(1);
    expect(
      await runPluginsCommand(
        { action: "list" },
        services(async () => "Run punktown in a checkout first.").services,
      ),
    ).toBe(1);
    expect(printed.slice(1)).toEqual([
      "None of your towns has a plugin called Figma: punktown plugins lists them.",
    ]);
  });
});
