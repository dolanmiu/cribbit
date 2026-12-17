import type { RunnerDuty, RunnerIdentity } from "../runner/runnerDuties";
import type { RunningCrib } from "../runningCrib";
import { owner } from "../sampleCrib.test-utils";
import { db } from "./fakeFirestore.test-utils";
import { createRunnerWrites } from "./runnerWrites";
import { seedCrib } from "./seedCrib.test-utils";
import { watchRunningCrib } from "./watchRunningCrib";

/** The browser tab these tests run the crib as. */
export const runner: RunnerIdentity = {
  id: "tab-1",
  uid: owner.uid,
  displayName: owner.displayName,
  kind: "browser",
  home: null,
  capacity: 8,
};

/** Seeds the sample crib and runs it as `runner`, watching what comes back. */
export const openAndRun = async () => {
  const cribId = "crib-1";
  const store = createRunnerWrites(db);
  const seen: RunningCrib[] = [];

  seedCrib(cribId);
  watchRunningCrib(
    db,
    cribId,
    (crib) => seen.push(crib),
    () => {},
  );

  const perform = (duty: RunnerDuty) => store.perform(cribId, runner, duty);

  return { store, cribId, perform, latest: () => seen.at(-1) };
};
