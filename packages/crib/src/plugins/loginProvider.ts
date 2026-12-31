import type { OAuthClientProvider } from "@modelcontextprotocol/client";

import type { PluginLogins } from "./pluginLogins";

/** How PunkTown introduces itself to a plugin's sign-in server. */
const clientName = "PunkTown";

/**
 * The MCP SDK's view of one plugin's sign-in on this computer: it reads and
 * saves everything through `logins`, so a sign-in survives the terminal
 * closing. `redirectUrl` is where the sign-in server sends the browser back
 * to, and `onRedirect` is handed the page to send the person to; when the
 * terminal only refreshes tokens, that means the person has to sign in again.
 */
export const loginProvider = (
  url: string,
  logins: PluginLogins,
  options: {
    readonly redirectUrl: string;
    readonly state?: string;
    readonly onRedirect: (authorizationUrl: URL) => void;
    readonly now: () => number;
  },
): OAuthClientProvider => {
  const login = () => logins.read(url);

  return {
    get redirectUrl() {
      return options.redirectUrl;
    },
    get clientMetadata() {
      return {
        client_name: clientName,
        redirect_uris: [options.redirectUrl],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      };
    },
    state: options.state === undefined ? undefined : () => options.state ?? "",
    clientInformation: async () => (await login()).client,
    saveClientInformation: (client) =>
      logins.update(url, (old) => ({ ...old, client, redirectUrl: options.redirectUrl })),
    tokens: async () => (await login()).tokens,
    saveTokens: (tokens) =>
      logins.update(url, (old) => ({
        ...old,
        tokens,
        savedAtMs: options.now(),
        codeVerifier: undefined,
      })),
    redirectToAuthorization: (authorizationUrl) => options.onRedirect(authorizationUrl),
    saveCodeVerifier: (codeVerifier) => logins.update(url, (old) => ({ ...old, codeVerifier })),
    codeVerifier: async () => (await login()).codeVerifier ?? "",
    discoveryState: async () => (await login()).discovery,
    saveDiscoveryState: (discovery) => logins.update(url, (old) => ({ ...old, discovery })),
    invalidateCredentials: (scope) =>
      logins.update(url, (old) => ({
        ...old,
        ...(scope === "all" || scope === "client" ? { client: undefined } : {}),
        ...(scope === "all" || scope === "tokens" ? { tokens: undefined } : {}),
        ...(scope === "all" || scope === "verifier" ? { codeVerifier: undefined } : {}),
        ...(scope === "all" || scope === "discovery" ? { discovery: undefined } : {}),
      })),
  };
};
