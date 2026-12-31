import type { FetchLike } from "@modelcontextprotocol/client";

/** The plugin the fake serves, and its sign-in server. */
export const pluginUrl = "https://mcp.example.com/mcp";
const authUrl = "https://auth.example.com";

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/**
 * A plugin that needs signing in and its OAuth server, as MCP describes them,
 * answering through `fetchFn`: it registers clients, swaps codes and refresh
 * tokens for access tokens, numbering each, and turns away any request to
 * the plugin that doesn't carry one it gave.
 */
export const fakeSignInServer = () => {
  const given = new Set<string>();
  const seen: string[] = [];
  let issued = 0;
  const issue = () => {
    issued += 1;
    given.add(`access-${issued}`);

    return json({
      access_token: `access-${issued}`,
      token_type: "Bearer",
      expires_in: 3600,
      refresh_token: `refresh-${issued}`,
    });
  };

  const fetchFn: FetchLike = async (input, init) => {
    const url = new URL(String(input));
    // The SDK sends forms as URLSearchParams, which read back as their encoded text.
    const body = new URLSearchParams(String(init?.body ?? ""));

    seen.push(`${init?.method ?? "GET"} ${url.origin}${url.pathname}`);

    if (url.href === pluginUrl) {
      const token = new Headers(init?.headers).get("authorization")?.replace(/^Bearer /, "");

      return token !== undefined && given.has(token)
        ? json({ jsonrpc: "2.0", id: 0, result: {} })
        : new Response("", {
            status: 401,
            headers: {
              "WWW-Authenticate": `Bearer resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource/mcp"`,
            },
          });
    }

    if (url.pathname.startsWith("/.well-known/oauth-protected-resource")) {
      return url.origin === "https://mcp.example.com"
        ? json({ resource: pluginUrl, authorization_servers: [authUrl] })
        : json({}, 404);
    }

    if (url.href === `${authUrl}/.well-known/oauth-authorization-server`) {
      return json({
        issuer: authUrl,
        authorization_endpoint: `${authUrl}/authorize`,
        token_endpoint: `${authUrl}/token`,
        registration_endpoint: `${authUrl}/register`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["none"],
      });
    }

    if (url.href === `${authUrl}/register`) {
      return json({ ...JSON.parse(String(init?.body)), client_id: "punktown-client" }, 201);
    }

    if (url.href === `${authUrl}/token`) {
      const grant = body.get("grant_type");

      return (grant === "authorization_code" && body.get("code") === "the-code") ||
        (grant === "refresh_token" && body.get("refresh_token")?.startsWith("refresh-"))
        ? issue()
        : json({ error: "invalid_grant" }, 400);
    }

    return json({}, 404);
  };

  return { fetchFn, seen };
};
