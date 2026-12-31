import { auth, type FetchLike } from "@modelcontextprotocol/client";

import { loginProvider } from "./loginProvider";
import type { PluginLogins } from "./pluginLogins";

/** What came back from the plugin's sign-in page, to the address it was sent back to. */
export type SignInReturn = { readonly code: string; readonly iss?: string };

/**
 * Signs this computer in to the plugin at `serverUrl`, as MCP's sign-in
 * works, once the runner is listening at `redirectUrl` for the browser to
 * come back: it finds the plugin's sign-in server, registers there afresh,
 * sends the person to sign in (`open`), and trades what comes `back` for
 * tokens, kept in `logins`. The terminal and the desktop app each listen in
 * their own way, and only a return carrying `state` may settle `back`.
 */
export const signInThrough = async (
  serverUrl: string,
  options: {
    readonly logins: PluginLogins;
    readonly redirectUrl: string;
    readonly state: string;
    readonly open: (authorizationUrl: string) => void;
    readonly back: Promise<SignInReturn>;
    readonly now: () => number;
    readonly fetchFn?: FetchLike;
  },
): Promise<void> => {
  const { logins, fetchFn } = options;
  const provider = loginProvider(serverUrl, logins, {
    redirectUrl: options.redirectUrl,
    state: options.state,
    onRedirect: (authorizationUrl) => options.open(authorizationUrl.toString()),
    now: options.now,
  });

  // The address the browser comes back to changes with each sign-in, so
  // PunkTown registers afresh with it rather than reusing an old one.
  await logins.update(serverUrl, (old) => ({ ...old, client: undefined, codeVerifier: undefined }));

  const first = await auth(provider, { serverUrl, forceReauthorization: true, fetchFn });

  if (first === "REDIRECT") {
    const { code, iss } = await options.back;

    await auth(provider, { serverUrl, authorizationCode: code, iss, fetchFn });
  }
};
