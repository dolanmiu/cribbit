import { auth, type FetchLike } from "@modelcontextprotocol/client";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import { answer, sameCode } from "../account/loopback";
import { loginProvider } from "./loginProvider";
import type { PluginLogins } from "./pluginLogins";

/** How long a sign-in waits for the browser to come back before giving up. */
const waitMs = 5 * 60_000;

type SignInOptions = {
  readonly logins: PluginLogins;
  /** Sends the person to the plugin's sign-in page, in the browser and on screen. */
  readonly open: (authorizationUrl: string) => void;
  readonly now: () => number;
  readonly waitMs?: number;
  readonly fetchFn?: FetchLike;
};

/** What came back to the terminal from the plugin's sign-in page. */
type Callback = { readonly code: string; readonly iss?: string };

/**
 * Signs this computer in to the plugin at `serverUrl`, as MCP's sign-in
 * works: the terminal finds the plugin's sign-in server, registers itself
 * there, and sends the person to sign in in their browser, which comes back
 * to a port on this computer only. The tokens it's given are kept in
 * `logins`, on this computer, for the terminal to hand its agents.
 *
 * Only a return carrying the one-off state the sign-in started with is
 * taken, so another page can't sign the terminal in to someone else's
 * account. It resolves once signed in, and rejects if the person says no,
 * the server turns it down, or the browser never comes back.
 */
export const signInToPlugin = async (serverUrl: string, options: SignInOptions): Promise<void> => {
  const { logins, open, now, fetchFn } = options;
  const state = randomBytes(24).toString("base64url");
  let settle: { resolve: (back: Callback) => void; reject: (error: Error) => void } | undefined;
  const callback = new Promise<Callback>((resolve, reject) => (settle = { resolve, reject }));

  const server = createServer((request, response) => {
    const at = new URL(request.url ?? "/", "http://127.0.0.1");

    if (request.method !== "GET" || at.pathname !== "/callback") {
      answer(response, 404, "Nothing here.");
      return;
    }

    if (!sameCode(at.searchParams.get("state") ?? "", state)) {
      answer(response, 400, "This sign-in didn't come from your terminal.");
      return;
    }

    const code = at.searchParams.get("code");

    if (at.searchParams.has("error") || code === null || code.length === 0) {
      answer(response, 400, "Signing in didn't go through. Head back to your terminal.");
      settle?.reject(
        new Error(
          `The plugin turned signing in down: ${at.searchParams.get("error") ?? "no code came back"}.`,
        ),
      );
      return;
    }

    answer(response, 200, "You're signed in. Head back to your terminal.");
    settle?.resolve({ code, iss: at.searchParams.get("iss") ?? undefined });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  const { port } = server.address() as AddressInfo;
  const redirectUrl = `http://127.0.0.1:${port}/callback`;
  const provider = loginProvider(serverUrl, logins, {
    redirectUrl,
    state,
    onRedirect: (authorizationUrl) => open(authorizationUrl.toString()),
    now,
  });
  const timer = setTimeout(
    () => settle?.reject(new Error("Signing in took too long, so it stopped. Try again.")),
    options.waitMs ?? waitMs,
  );

  try {
    // The address the browser comes back to changes with each sign-in, so
    // Cribbit registers afresh with it rather than reusing an old one.
    await logins.update(serverUrl, (old) => ({
      ...old,
      client: undefined,
      codeVerifier: undefined,
    }));

    const first = await auth(provider, { serverUrl, forceReauthorization: true, fetchFn });

    if (first === "REDIRECT") {
      const { code, iss } = await callback;

      await auth(provider, { serverUrl, authorizationCode: code, iss, fetchFn });
    }
  } finally {
    clearTimeout(timer);
    server.close();
  }
};
