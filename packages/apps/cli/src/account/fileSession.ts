import type { Persistence } from "firebase/auth";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

type Stored = Record<string, unknown>;

/**
 * Firebase Auth's own storage contract. Auth only offers browser storage and
 * memory, so the terminal implements the contract it uses inside: Auth makes
 * one instance of the class it is given and calls these.
 */
type PersistenceContract = {
  readonly type: "LOCAL";
  _isAvailable(): Promise<boolean>;
  _set(key: string, value: unknown): Promise<void>;
  _get(key: string): Promise<unknown>;
  _remove(key: string): Promise<void>;
  _addListener(key: string, listener: () => void): void;
  _removeListener(key: string, listener: () => void): void;
};

const readStored = async (path: string): Promise<Stored> => {
  try {
    return JSON.parse(await readFile(path, "utf8")) as Stored;
  } catch {
    return {};
  }
};

const writeStored = async (path: string, stored: Stored): Promise<void> => {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(path, JSON.stringify(stored), { mode: 0o600 });
};

/**
 * Keeps the signed-in session in the file at `path`, readable only by its
 * owner, so the terminal stays signed in between runs as a browser does. It
 * holds a refresh token, so it is as private as a browser's own storage.
 */
export const fileSession = (path: string): Persistence => {
  class FileSession implements PersistenceContract {
    static readonly type = "LOCAL";
    readonly type = "LOCAL";

    async _isAvailable(): Promise<boolean> {
      return true;
    }

    async _set(key: string, value: unknown): Promise<void> {
      await writeStored(path, { ...(await readStored(path)), [key]: value });
    }

    async _get(key: string): Promise<unknown> {
      return (await readStored(path))[key] ?? null;
    }

    async _remove(key: string): Promise<void> {
      const stored = Object.entries(await readStored(path));

      await writeStored(path, Object.fromEntries(stored.filter(([name]) => name !== key)));
    }

    // Only one terminal process uses a session at a time, so nothing to hear.
    _addListener(): void {}

    _removeListener(): void {}
  }

  return FileSession as unknown as Persistence;
};

/** Forgets the session, signing the terminal out. */
export const forgetSession = async (path: string): Promise<void> => {
  await rm(path, { force: true });
};
