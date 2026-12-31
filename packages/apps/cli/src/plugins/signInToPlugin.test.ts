// @vitest-environment node
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createPluginSignIns, type PluginLogins } from "@punktown/crib/plugins";

import { fakeSignInServer, pluginUrl } from "./fakeSignInServer.test-utils";
import { pluginLogins } from "./pluginLogins";
import { signInToPlugin } from "./signInToPlugin";

let folder: string;
let logins: PluginLogins;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "punktown-logins-"));
  logins = pluginLogins(join(folder, "plugin-logins.json"));
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

/** Plays the person's browser: follows the sign-in page straight back to the terminal. */
const browser = (code = "the-code") => {
  const visits: Response[] = [];
  const open = (authorizationUrl: string) => {
    const page = new URL(authorizationUrl);
    const back = new URL(page.searchParams.get("redirect_uri") ?? "");

    back.searchParams.set("code", code);
    back.searchParams.set("state", page.searchParams.get("state") ?? "");
    void fetch(back).then((response) => visits.push(response));
  };

  return { open, visits };
};

const httpPlugin = { type: "http" as const, name: "Notion", url: pluginUrl, headers: [] };

describe("signing in to a plugin", () => {
  it("signs in through the browser, keeping the tokens on this computer only", async () => {
    const { fetchFn } = fakeSignInServer();
    const { open, visits } = browser();

    await signInToPlugin(pluginUrl, { logins, open, now: () => 0, fetchFn });

    expect(await logins.read(pluginUrl)).toMatchObject({
      client: { client_id: "punktown-client" },
      tokens: { access_token: "access-1", refresh_token: "refresh-1" },
      savedAtMs: 0,
    });
    expect(visits[0].status).toBe(200);
    expect((await stat(join(folder, "plugin-logins.json"))).mode & 0o777).toBe(0o600);
  });

  it("turns away a return that didn't start here, and stops when the plugin says no", async () => {
    const { fetchFn } = fakeSignInServer();
    const forged: Response[] = [];

    await expect(
      signInToPlugin(pluginUrl, {
        logins,
        now: () => 0,
        fetchFn,
        waitMs: 2000,
        open: (authorizationUrl) => {
          const page = new URL(authorizationUrl);
          const back = new URL(page.searchParams.get("redirect_uri") ?? "");
          const said = new URL(back);

          back.searchParams.set("code", "the-code");
          back.searchParams.set("state", "someone-else");
          said.searchParams.set("error", "access_denied");
          said.searchParams.set("state", page.searchParams.get("state") ?? "");
          void fetch(back)
            .then((response) => forged.push(response))
            .then(() => fetch(said));
        },
      }),
    ).rejects.toThrow("The plugin turned signing in down: access_denied.");

    expect(forged[0].status).toBe(400);
    expect((await logins.read(pluginUrl)).tokens).toBeUndefined();
  });

  it("hands agents the token, refreshes it before it runs out, and leaves out a plugin needing a sign-in", async () => {
    const { fetchFn } = fakeSignInServer();
    let nowMs = 0;
    const signIns = createPluginSignIns({ logins, now: () => nowMs, fetchFn });
    const stdio = { name: "punktown", command: "node", args: [], env: [] };

    expect(await signIns.attach([stdio, httpPlugin])).toEqual({
      servers: [stdio],
      needSignIn: [httpPlugin],
    });

    await signInToPlugin(pluginUrl, { logins, open: browser().open, now: () => nowMs, fetchFn });

    const bearer = (token: string) => ({
      servers: [
        stdio,
        { ...httpPlugin, headers: [{ name: "Authorization", value: `Bearer ${token}` }] },
      ],
      needSignIn: [],
    });

    expect(await signIns.attach([stdio, httpPlugin])).toEqual(bearer("access-1"));

    nowMs = 56 * 60_000;

    expect(await signIns.attach([stdio, httpPlugin])).toEqual(bearer("access-2"));
    expect((await logins.read(pluginUrl)).savedAtMs).toBe(56 * 60_000);
  });

  it("forgets one plugin's sign-in, or all of them", async () => {
    await logins.update(pluginUrl, () => ({ redirectUrl: "http://127.0.0.1:1/callback" }));
    await logins.update("https://other.example.com/mcp", () => ({ redirectUrl: "x" }));
    await logins.forget(pluginUrl);

    expect(await logins.read(pluginUrl)).toEqual({});
    expect(await logins.read("https://other.example.com/mcp")).toEqual({ redirectUrl: "x" });

    await logins.forgetAll();

    expect(await logins.read("https://other.example.com/mcp")).toEqual({});
  });

  it("leaves a plugin out once its refresh is turned down, until someone signs in again", async () => {
    const { fetchFn } = fakeSignInServer();
    const signIns = createPluginSignIns({ logins, now: () => 2 * 3600_000, fetchFn });

    await signInToPlugin(pluginUrl, { logins, open: browser().open, now: () => 0, fetchFn });
    await logins.update(pluginUrl, (old) => ({
      ...old,
      tokens: {
        access_token: "access-1",
        token_type: "Bearer",
        expires_in: 3600,
        refresh_token: "revoked",
      },
    }));

    expect(await signIns.attach([httpPlugin])).toEqual({ servers: [], needSignIn: [httpPlugin] });
  });
});
