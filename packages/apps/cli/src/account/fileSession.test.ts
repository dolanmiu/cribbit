// @vitest-environment node
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { fileSession, forgetSession } from "./fileSession";

type Storage = {
  readonly type: string;
  _isAvailable(): Promise<boolean>;
  _set(key: string, value: unknown): Promise<void>;
  _get(key: string): Promise<unknown>;
  _remove(key: string): Promise<void>;
};

let scratch: string;

/** The storage as Firebase Auth makes and uses it: one instance of the class. */
const open = (path: string): Storage => {
  const FileSession = fileSession(path) as unknown as new () => Storage;

  return new FileSession();
};

beforeEach(async () => {
  scratch = await mkdtemp(join(tmpdir(), "punktown-session-"));
});

afterEach(async () => {
  await rm(scratch, { recursive: true, force: true });
});

describe("fileSession", () => {
  it("keeps the session between runs, in a file only its owner can read", async () => {
    const path = join(scratch, "config", "session.json");
    const user = { uid: "pip-uid", stsTokenManager: { refreshToken: "secret" } };

    await open(path)._set("firebase:authUser", user);

    expect(await open(path)._get("firebase:authUser")).toEqual(user);
    expect(await open(path)._get("missing")).toBeNull();
    expect((await stat(path)).mode & 0o777).toBe(0o600);
    expect(await open(path)._isAvailable()).toBe(true);
  });

  it("forgets a key, and the whole session on signing out", async () => {
    const path = join(scratch, "session.json");
    const storage = open(path);

    await storage._set("a", 1);
    await storage._set("b", 2);
    await storage._remove("a");

    expect(JSON.parse(await readFile(path, "utf8"))).toEqual({ b: 2 });

    await forgetSession(path);

    expect(await storage._get("b")).toBeNull();
  });
});
