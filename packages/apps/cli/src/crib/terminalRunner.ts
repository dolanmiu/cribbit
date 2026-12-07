import type { Firestore } from "firebase/firestore";
import { randomUUID } from "node:crypto";

import { createDutyPerformer, type RunnerIdentity, type RunningCrib } from "@cribbit/crib";
import { createRunnerWrites, watchRunningCrib } from "@cribbit/crib/firestore";
import { runnerSettings } from "@cribbit/models";

import type { TerminalAccount } from "../account/terminalAccounts";

/**
 * Who this terminal runs as: a runner offering only the checkout's home, so it
 * takes on the checkout's critter and nothing else.
 */
export function terminalRunner(account: TerminalAccount, home: string): RunnerIdentity {
  return {
    id: randomUUID(),
    uid: account.uid,
    displayName: account.displayName,
    kind: "cli",
    home,
    capacity: runnerSettings.terminalCapacity,
  };
}

/**
 * Makes this terminal one of the computers running `cribId` as `runner`, until
 * the returned function stops it. It does what `runnerDuties` says is its share, as a browser
 * tab does, both when the crib changes and on a steady tick, and hands each
 * new look at the crib to `onCrib`.
 *
 * Stopping removes the runner, so its critter waits for the terminal's return
 * rather than for the others to notice it has gone quiet.
 */
export function runInTerminal(
  db: Firestore,
  cribId: string,
  runner: RunnerIdentity,
  onCrib: (crib: RunningCrib) => void,
  onError: (error: unknown) => void,
): () => Promise<void> {
  const writes = createRunnerWrites(db);
  const performDuties = createDutyPerformer(writes, cribId, runner);
  let latest: RunningCrib | null = null;
  const lookOver = (): void => {
    if (latest !== null) {
      performDuties(latest, Date.now());
    }
  };
  const unwatch = watchRunningCrib(
    db,
    cribId,
    (crib) => {
      latest = crib;
      onCrib(crib);
      lookOver();
    },
    onError,
  );
  const timer = setInterval(lookOver, runnerSettings.dutyTickSeconds * 1000);

  return async () => {
    clearInterval(timer);
    unwatch();
    await writes.stopRunner(cribId, runner.id).catch(() => {});
  };
}
