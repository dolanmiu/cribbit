import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { type AgentKey, agentKeyFrom, type KeyStore, keyUseOf } from "@punktown/crib/keys";

/** The file API keys added here are kept in, beside the terminal's own session. */
export const keysFile = (configDir: string): string => join(configDir, "agent-keys.json");

/** Where an agent that keeps how it signs in within a folder gets one for each key. */
const homesFolder = (configDir: string): string => join(configDir, "agent-homes");

/** A key as the file holds it, which only this file ever reads whole. */
type KeptKey = AgentKey & { readonly secret: string };

const unreadable = "This computer's list of API keys can't be read.";

const keptKeyFrom = (value: unknown): KeptKey => {
  const { secret } = (value ?? {}) as { readonly secret?: unknown };

  if (typeof secret !== "string") {
    throw new Error(unreadable);
  }

  return { ...agentKeyFrom(value), secret };
};

/** The keys `text` lists. What's wrong with one that isn't JSON goes unsaid, since that quotes it, keys and all. */
const listedIn = (text: string): unknown => {
  try {
    return (JSON.parse(text) as { readonly keys?: unknown } | null)?.keys;
  } catch {
    throw new Error(unreadable);
  }
};

/**
 * Every key kept, or none before any was added. A file that can't be read
 * throws, rather than passing for an empty one: an agent would then sign in
 * by itself, and spend what its keys' quotas were set to save.
 */
const readKept = async (configDir: string): Promise<KeptKey[]> => {
  const text = await readFile(keysFile(configDir), "utf8").catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }

    throw error;
  });

  if (text === null) {
    return [];
  }

  const keys = listedIn(text);

  if (!Array.isArray(keys)) {
    throw new Error(unreadable);
  }

  return keys.map(keptKeyFrom);
};

/** Writes a private file whole, in place of any there. */
const writePrivately = async (path: string, text: string): Promise<void> => {
  const next = `${path}.${process.pid}.tmp`;

  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(next, text, { mode: 0o600 });
  await rename(next, path);
};

/** Takes away the folders of keys no longer kept, which may hold what they signed in with. */
const forgetHomes = async (configDir: string, kept: readonly AgentKey[]): Promise<void> => {
  const folder = homesFolder(configDir);
  const homes = await readdir(folder).catch(() => []);
  const gone = homes.filter((home) => !kept.some(({ id }) => id === home));

  await Promise.all(gone.map((home) => rm(join(folder, home), { recursive: true, force: true })));
};

/**
 * Keeps API keys in `agent-keys.json` in `configDir`, readable only by its
 * owner, which the desktop app shares. A listing leaves the keys themselves
 * out, so nothing that shows or chooses among them could give one away.
 */
export const keyFile = (configDir: string): KeyStore => ({
  list: async () => (await readKept(configDir)).map(agentKeyFrom),
  save: async (keys, secrets = {}) => {
    const before = await readKept(configDir);
    const kept = keys.map((key): KeptKey => {
      const secret = secrets[key.id] ?? before.find(({ id }) => id === key.id)?.secret;

      if (secret === undefined) {
        throw new Error(`“${key.name}” has no key to keep.`);
      }

      return { ...agentKeyFrom(key), secret };
    });

    await writePrivately(keysFile(configDir), `${JSON.stringify({ keys: kept }, null, 2)}\n`);
    await forgetHomes(configDir, kept);
  },
});

/**
 * The environment that has an agent use `key`, from the one it would have
 * had: with the key in it, whatever it would use first left out, and a
 * folder of the key's own for an agent that keeps how it signs in within one.
 */
export const environmentWith = async (
  configDir: string,
  key: AgentKey,
  environment: NodeJS.ProcessEnv,
): Promise<NodeJS.ProcessEnv> => {
  const { variable, without, sets, home } = keyUseOf(key);
  const kept = (await readKept(configDir)).find(({ id }) => id === key.id);

  if (kept === undefined) {
    throw new Error(`“${key.name}” was taken away before its agent could start.`);
  }

  const given = {
    ...Object.fromEntries(Object.entries(environment).filter(([name]) => !without.includes(name))),
    ...sets,
    [variable]: kept.secret,
  };

  if (home === null) {
    return given;
  }

  const folder = join(homesFolder(configDir), key.id);

  await mkdir(folder, { recursive: true, mode: 0o700 });
  await Promise.all(
    Object.entries(home.files).map(([path, text]) => writePrivately(join(folder, path), text)),
  );

  return { ...given, [home.variable]: folder };
};
