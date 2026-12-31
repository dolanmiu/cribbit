import { afterEach, describe, expect, it, vi } from "vitest";

import type { StoredPlugin } from "@punktown/crib/firestore";
import { viewSpec } from "@punktown/crib/views";

/** The desktop app's side, in the test: the sign-ins file, and the app's own `fetch`. */
const tauri = vi.hoisted(() => {
  let stored: string | null = null;

  return {
    stored: () => stored,
    keep: (text: string | null) => {
      stored = text;
    },
    invoke: vi.fn(async (command: string, args?: Record<string, unknown>) => {
      if (command === "read_plugin_logins") {
        return stored;
      }

      if (command === "write_plugin_logins") {
        stored = args?.logins as string;
      }

      // The Rust side listens for the browser on this port.
      return command === "listen_for_plugin_sign_in" ? 4242 : undefined;
    }),
    fetch: vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async () => new Response(null, { status: 401 }),
    ),
    /** What the Rust side tells the window once the browser is back. */
    Channel: class<Message> {
      constructor(readonly onmessage: (message: Message) => void) {}
    },
    signInThrough: vi.fn(),
  };
});

vi.mock("@tauri-apps/api/core", () => ({ invoke: tauri.invoke, Channel: tauri.Channel }));
vi.mock("@tauri-apps/plugin-http", () => ({ fetch: tauri.fetch }));
vi.mock("@punktown/crib/plugins", async (original) => ({
  ...(await original<object>()),
  signInThrough: tauri.signInThrough,
}));

const { desktopPluginLogins, desktopPlugins } = await import("./desktopPlugins");

type Sent = { readonly onmessage: (message: unknown) => void };

/** What the window passed for the browser's return, and how the sign-in was begun. */
const listened = () => {
  const call = tauri.invoke.mock.calls.find(([command]) => command === "listen_for_plugin_sign_in");

  return call?.[1] as { state: string; onBack: Sent };
};

const calendar = {
  type: "http" as const,
  name: "Calendar",
  url: "https://mcp.example.com",
  headers: [],
};
const notion = {
  type: "http" as const,
  name: "Notion",
  url: "https://mcp.notion.com",
  headers: [],
};

afterEach(() => {
  tauri.keep(null);
  tauri.fetch.mockReset();
  tauri.fetch.mockImplementation(async () => new Response(null, { status: 401 }));
  tauri.invoke.mockClear();
  tauri.signInThrough.mockReset();
  vi.restoreAllMocks();
});

describe("desktopPluginLogins", () => {
  it("keeps sign-ins in the terminal's file, leaving the others as they are", async () => {
    tauri.keep(JSON.stringify({ [notion.url]: { savedAtMs: 1 } }));

    await desktopPluginLogins.update(calendar.url, () => ({ savedAtMs: 2 }));

    expect(JSON.parse(tauri.stored() ?? "")).toEqual({
      [notion.url]: { savedAtMs: 1 },
      [calendar.url]: { savedAtMs: 2 },
    });
    expect(await desktopPluginLogins.read(calendar.url)).toEqual({ savedAtMs: 2 });
    expect(await desktopPluginLogins.read("https://elsewhere.example.com")).toEqual({});
  });
});

describe("desktopPlugins", () => {
  it("hands over a plugin signed in to with its token, and leaves out one that turns agents away", async () => {
    tauri.keep(
      JSON.stringify({
        [calendar.url]: {
          tokens: { access_token: "from-the-terminal", token_type: "Bearer" },
          savedAtMs: Date.now(),
        },
      }),
    );

    const signedIn = await desktopPlugins().signIntoPlugins([calendar, notion]);

    expect(signedIn).toEqual({
      servers: [
        { ...calendar, headers: [{ name: "Authorization", value: "Bearer from-the-terminal" }] },
      ],
      needSignIn: [notion],
    });
    // Asked through the app's own fetch, which a plugin's missing CORS doesn't stop.
    expect(tauri.fetch).toHaveBeenCalledWith(
      notion.url,
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("reads a plugin for a view through the app's own fetch, saying when it needs signing in to", async () => {
    const spec = viewSpec.parse({
      title: "The week",
      everyMinutes: 15,
      sources: { events: { plugin: "Notion", tool: "list_events" } },
      blocks: [{ kind: "list", data: `{ "items": [] }` }],
    });
    const plugin = { id: "p1", name: "Notion", url: notion.url, piece: "calendar", addedAtMs: 1 };

    await expect(desktopPlugins().readPlugins([plugin as StoredPlugin], spec)).rejects.toThrow(
      /sign/i,
    );
    expect(tauri.fetch).toHaveBeenCalledWith(
      expect.stringContaining(notion.url),
      expect.anything(),
    );
  });

  it("says where this computer stands with each plugin", async () => {
    const { pluginSignIns } = desktopPlugins();

    tauri.keep(JSON.stringify({ [calendar.url]: { tokens: { access_token: "t" } } }));
    tauri.fetch.mockImplementation(async (url) =>
      url === notion.url ? new Response(null, { status: 401 }) : new Response("{}"),
    );

    expect(await pluginSignIns.standing(calendar.url)).toBe("signedIn");
    expect(await pluginSignIns.standing(notion.url)).toBe("needsSignIn");
    expect(await pluginSignIns.standing("https://open.example.com")).toBe("needsNone");

    await pluginSignIns.signOut(calendar.url);

    expect(JSON.parse(tauri.stored() ?? "")).toEqual({});
  });

  it("signs in through the browser, coming back to the Rust side's port with its state", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    let back: Promise<unknown> = Promise.resolve();

    tauri.signInThrough.mockImplementation(async (_url, options) => {
      options.open("https://auth.example.com/authorize");
      back = options.back;
      await options.back;
    });
    const signingIn = desktopPlugins().pluginSignIns.signIn(notion.url);

    await vi.waitFor(() => expect(tauri.signInThrough).toHaveBeenCalled());
    const { state, onBack } = listened();

    expect(state).toMatch(/^[0-9a-f]{48}$/);
    expect(tauri.signInThrough).toHaveBeenCalledWith(
      notion.url,
      expect.objectContaining({
        redirectUrl: "http://127.0.0.1:4242/callback",
        state,
        logins: desktopPluginLogins,
        fetchFn: tauri.fetch,
      }),
    );
    // Its page opens as any link asking for a window of its own: in the browser.
    expect(open).toHaveBeenCalledWith("https://auth.example.com/authorize", "_blank");

    onBack.onmessage({ kind: "signedIn", code: "c0de", iss: null });

    await signingIn;
    expect(await back).toEqual({ code: "c0de", iss: undefined });
  });

  it("says why when the plugin turns signing in down", async () => {
    tauri.signInThrough.mockImplementation(async (_url, options) => {
      await options.back;
    });
    const signingIn = desktopPlugins().pluginSignIns.signIn(notion.url);

    await vi.waitFor(() => expect(tauri.signInThrough).toHaveBeenCalled());
    listened().onBack.onmessage({ kind: "refused", why: "access_denied" });

    await expect(signingIn).rejects.toThrow("The plugin turned signing in down: access_denied.");
  });
});
