import {
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll } from "vitest";

import { serverClaim } from "@punktown/models";

/**
 * The compiled rules, which `npm test` rebuilds before the emulator starts, so
 * every run exercises the current source rather than a stale build.
 */
const rules = readFileSync(
  fileURLToPath(new URL("../dist/firestore.rules", import.meta.url)),
  "utf8",
);

/**
 * How long a file may wait for its rules to load. Every file loads them into
 * its own project at once, and the emulator compiles them in turn, so the
 * last file waits on all the others: that wait grows with the rules and the
 * number of files, and on CI's smaller runners it outgrew the 20 seconds the
 * other hooks get.
 */
const rulesLoadTimeout = 90_000;

/**
 * One emulator project per test file, cleared between tests. A `demo-` project
 * needs no real Firebase project or login, and the random suffix keeps files
 * that run in parallel from clearing each other's data.
 */
export const useRulesTestEnvironment = (): (() => RulesTestEnvironment) => {
  let environment: RulesTestEnvironment;

  beforeAll(async () => {
    environment = await initializeTestEnvironment({
      projectId: `demo-punktown-${randomUUID().slice(0, 8)}`,
      firestore: { rules },
    });
  }, rulesLoadTimeout);

  afterEach(async () => {
    await environment.clearFirestore();
  });

  afterAll(async () => {
    await environment.cleanup();
  });

  return () => environment;
};

export const ownerUid = "owner-1";
export const playerUid = "player-1";
export const strangerUid = "stranger-1";

export const serverUid = "punktown-server";

export const signedInAs = (environment: RulesTestEnvironment, uid: string): RulesTestContext => {
  return environment.authenticatedContext(uid);
};

/** PunkTown's own server account, signed in with the claim only it carries. */
export const signedInAsServer = (environment: RulesTestEnvironment): RulesTestContext => {
  return environment.authenticatedContext(serverUid, { [serverClaim]: true });
};
