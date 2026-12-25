import type { RunningCrib, StoredCritter, StoredRunner } from "./runningCrib";

/** The minute the sample crib's clock reads and its critters' needs were stored at. */
export const sampleMinute = 9 * 60 + 40;

/** Whose computer the sample runners are. */
export const owner = { uid: "pip-uid", displayName: "Pip" } as const;

/** A runner in the sample crib, beating just now unless told otherwise. */
export const sampleRunner = (overrides: Partial<StoredRunner> = {}): StoredRunner => {
  return {
    id: "runner-1",
    uid: owner.uid,
    displayName: owner.displayName,
    kind: "browser",
    home: null,
    capacity: 8,
    startedAtMs: Date.now(),
    heartbeatAtMs: Date.now(),
    ...overrides,
  };
};

/** One of each status, so every way needs drain is in the crib. */
const critters: readonly [StoredCritter, ...StoredCritter[]] = [
  {
    id: "pip",
    name: "Pip",
    species: "frog",
    home: null,
    status: "working",
    runner: null,
    meal: null,
    order: null,
    activity: null,
    question: null,
    workingAt: null,
    errand: null,
    quietSinceMs: null,
    needs: {
      tending: null,
      minute: sampleMinute,
      levels: { hunger: 64, energy: 41, fun: 72, social: 58, hygiene: 80, comfort: 66 },
    },
  },
  {
    id: "clover",
    name: "Clover",
    species: "rabbit",
    home: null,
    status: "blocked",
    runner: null,
    meal: null,
    order: null,
    activity: null,
    question: null,
    workingAt: null,
    errand: null,
    quietSinceMs: null,
    needs: {
      tending: null,
      minute: sampleMinute,
      levels: { hunger: 77, energy: 69, fun: 46, social: 33, hygiene: 88, comfort: 61 },
    },
  },
  {
    id: "bramble",
    name: "Bramble",
    species: "bear",
    home: null,
    status: "complete",
    runner: null,
    meal: null,
    order: null,
    activity: null,
    question: null,
    workingAt: null,
    errand: null,
    quietSinceMs: null,
    needs: {
      tending: "hunger",
      minute: sampleMinute,
      levels: { hunger: 27, energy: 84, fun: 79, social: 70, hygiene: 52, comfort: 90 },
    },
  },
];

/** A local crib with three free critters and nobody running it, its clock set just now. */
export const sampleCrib = (): RunningCrib => {
  return {
    cribId: "crib-1",
    name: "Mossbell Meadow",
    ownerUid: owner.uid,
    hosting: "local",
    clock: { minute: sampleMinute, speed: "play", setAtMs: Date.now(), keptAtMs: Date.now() },
    timeZone: "Europe/London",
    taskLimitMinutes: null,
    mergeOnAccept: false,
    runners: [],
    critters,
    tasks: [],
    hires: [],
    furniture: [],
    larder: {},
    pets: [],
    petStock: {},
  };
};
