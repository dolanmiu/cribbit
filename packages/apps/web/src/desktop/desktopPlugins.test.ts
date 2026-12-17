import { afterEach, describe, expect, it, vi } from "vitest";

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

      return undefined;
    }),
    fetch: vi.fn(async () => new Response(null, { status: 401 })),
  };
});

vi.mock("@tauri-apps/api/core", () => ({ invoke: tauri.invoke }));
vi.mock("@tauri-apps/plugin-http", () => ({ fetch: tauri.fetch }));

const { desktopPluginLogins, desktopSignIntoPlugins } = await import("./desktopPlugins");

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
  tauri.fetch.mockClear();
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

describe("desktopSignIntoPlugins", () => {
  it("hands over a plugin signed in to with its token, and leaves out one that turns agents away", async () => {
    tauri.keep(
      JSON.stringify({
        [calendar.url]: {
          tokens: { access_token: "from-the-terminal", token_type: "Bearer" },
          savedAtMs: Date.now(),
        },
      }),
    );

    const signedIn = await desktopSignIntoPlugins()([calendar, notion]);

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
});
