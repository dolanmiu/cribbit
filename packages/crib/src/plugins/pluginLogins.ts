import type {
  OAuthDiscoveryState,
  StoredOAuthClientInformation,
  StoredOAuthTokens,
} from "@modelcontextprotocol/client";

/**
 * What this computer holds to sign its agents in to one plugin: how PunkTown
 * registered with the plugin's sign-in server, where that server is, the
 * tokens it gave, and, while a sign-in is under way, its PKCE verifier.
 */
export type PluginLogin = {
  readonly client?: StoredOAuthClientInformation;
  readonly redirectUrl?: string;
  readonly discovery?: OAuthDiscoveryState;
  readonly tokens?: StoredOAuthTokens;
  /** When the tokens were saved, so their `expires_in` can be counted from it. */
  readonly savedAtMs?: number;
  readonly codeVerifier?: string;
};

/** The plugin sign-ins kept on this computer, by each plugin's address. */
export type PluginLogins = {
  read(url: string): Promise<PluginLogin>;
  /** Changes one plugin's sign-in, read fresh so a sign-in from another terminal isn't lost. */
  update(url: string, change: (login: PluginLogin) => PluginLogin): Promise<void>;
  /** Forgets this computer's sign-in to one plugin. */
  forget(url: string): Promise<void>;
  /** Forgets every plugin sign-in, as signing the terminal out does. */
  forgetAll(): Promise<void>;
};
