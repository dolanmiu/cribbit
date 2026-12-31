import { homedir } from "node:os";
import { join } from "node:path";

/** Where the terminal app keeps its files, and the web app it signs in through. */
export type CliSettings = {
  /** Holds the signed-in session and this computer's id, readable only by its owner. */
  readonly configDir: string;
  /** The PunkTown web app, which signs the terminal in and founds new cribs. */
  readonly webUrl: string;
};

/** The platform's place for a user's settings, as other command-line tools use it. */
const defaultConfigDir = (env: NodeJS.ProcessEnv, platform: NodeJS.Platform): string => {
  if (platform === "win32" && env.APPDATA !== undefined) {
    return join(env.APPDATA, "punktown");
  }

  return join(env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "punktown");
};

/**
 * The settings this run uses. `PUNKTOWN_CONFIG_DIR` and `PUNKTOWN_WEB_URL`
 * override the defaults, so development can point the terminal at a local
 * web app and keep its session apart from a real one.
 */
export const readSettings = (
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): CliSettings => {
  return {
    configDir: env.PUNKTOWN_CONFIG_DIR ?? defaultConfigDir(env, platform),
    webUrl: (env.PUNKTOWN_WEB_URL ?? "https://cribbit-app.web.app").replace(/\/+$/, ""),
  };
};
