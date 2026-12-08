import type { McpServerStdio } from "@agentclientprotocol/sdk";

/** How this process was started, which an agent repeats to start `cribbit mcp`. */
export type SelfLaunch = {
  /** The Node that runs the terminal app. */
  readonly execPath: string;
  /** Node's own options, such as `--import tsx` in development. */
  readonly execArgv: readonly string[];
  /** The terminal app's script. */
  readonly script: string;
  /** Turns a module name, such as `tsx`, into where it is, for an agent starting elsewhere. */
  readonly resolve: (specifier: string) => string;
};

/** Settings `cribbit mcp` needs from the terminal that an agent's environment may not pass on. */
const passedOn = /^(CRIBBIT_|VITE_FIREBASE_)/;

/**
 * Node's options as an agent can repeat them from its own folder: modules
 * loaded with `--import` are found from here, and an env file is left out,
 * since the settings it gave are passed on as they are.
 */
const portableOptions = (execArgv: readonly string[], resolve: (specifier: string) => string) => {
  return execArgv.flatMap((option, index): string[] => {
    const imported = execArgv[index - 1] === "--import";

    if (option.startsWith("--env-file")) {
      return [];
    }

    if (option.startsWith("--import=")) {
      return [`--import=${resolve(option.slice("--import=".length))}`];
    }

    return [imported && !option.startsWith(".") ? resolve(option) : option];
  });
};

/**
 * The crib's tools as an MCP server an agent starts for itself: this same
 * terminal app, run as `cribbit mcp` for the critter the agent works for.
 * Every ACP agent can start a server over stdio, so this reaches all of them.
 * It runs as whoever the terminal is signed in as, from the session in
 * `configDir`.
 */
export const cribToolsServer = (
  { cribId, critterId, configDir }: { cribId: string; critterId: string; configDir: string },
  self: SelfLaunch,
  env: NodeJS.ProcessEnv,
): McpServerStdio => {
  const settings = Object.entries(env).flatMap(([name, value]) =>
    passedOn.test(name) && value !== undefined && name !== "CRIBBIT_CONFIG_DIR"
      ? [{ name, value }]
      : [],
  );

  return {
    name: "cribbit",
    command: self.execPath,
    args: [
      ...portableOptions(self.execArgv, self.resolve),
      self.script,
      "mcp",
      "--crib",
      cribId,
      "--critter",
      critterId,
    ],
    env: [{ name: "CRIBBIT_CONFIG_DIR", value: configDir }, ...settings],
  };
};
