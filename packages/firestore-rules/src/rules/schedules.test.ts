import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  type DocumentData,
  getDocs,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, scheduleSettings } from "@punktown/models";

import { cribId, newLease, runningRunner, seed, seedCrib, yesterday } from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const schedulePath = cribChildPath(cribId, "schedules", "pip");

const shift = { days: ["mon"], times: [480], task: "Check my calendar", startedAtMs: 1 };

/** Pip's schedule as `uid` writes it, just now. */
const setBy = (uid: string, more: DocumentData = {}): DocumentData => ({
  shifts: { "shift-1": shift },
  ask: null,
  timeZone: "Europe/London",
  writtenBy: uid,
  writtenAt: serverTimestamp(),
  ...more,
});

describe("schedules", () => {
  const environment = useRulesTestEnvironment();
  const as = (uid: string) => doc(signedInAs(environment(), uid).firestore(), schedulePath);

  /** Pip run by `uid`'s runner, which beat just now. */
  const runBy = (uid: string) =>
    seed(environment(), {
      [cribChildPath(cribId, "runners", "runner-1")]: runningRunner(uid, 0),
      [cribChildPath(cribId, "leases", "pip")]: { ...newLease("runner-1", uid), since: yesterday },
    });

  it("has whoever runs a critter set when it works, for the whole crib to read", async () => {
    await seedCrib(environment());
    await runBy(playerUid);

    await assertFails(setDoc(as(ownerUid), setBy(ownerUid)));
    await assertSucceeds(setDoc(as(playerUid), setBy(playerUid)));
    await assertFails(setDoc(as(ownerUid), setBy(ownerUid, { shifts: {} })));

    const schedules = (uid: string) =>
      getDocs(
        collection(signedInAs(environment(), uid).firestore(), cribChildPath(cribId, "schedules")),
      );

    await assertSucceeds(schedules(ownerUid));
    await assertFails(schedules(strangerUid));
  });

  it("leaves it to whoever set it while nothing runs the critter", async () => {
    await seedCrib(environment());
    await assertFails(setDoc(as(playerUid), setBy(playerUid)));

    await seed(environment(), {
      [schedulePath]: { ...setBy(playerUid), writtenAt: yesterday },
    });
    await assertFails(setDoc(as(ownerUid), setBy(ownerUid)));
    await assertSucceeds(setDoc(as(playerUid), setBy(playerUid, { shifts: {} })));
    await assertFails(deleteDoc(as(playerUid)));
  });

  it("keeps each to its shape, signed by whoever set it, and just now", async () => {
    await seedCrib(environment());
    await runBy(playerUid);

    const refused: readonly DocumentData[] = [
      setBy(ownerUid),
      setBy(playerUid, { writtenAt: yesterday }),
      setBy(playerUid, { ask: "Every day at 8" }),
      setBy(playerUid, {
        ask: { id: "ask-1", text: "a".repeat(scheduleSettings.askLength + 1), problem: null },
      }),
      setBy(playerUid, {
        shifts: Object.fromEntries(
          Array.from({ length: scheduleSettings.mostShifts + 1 }, (_, index) => [index, shift]),
        ),
      }),
    ];

    for (const schedule of refused) {
      await assertFails(setDoc(as(playerUid), schedule));
    }

    await assertSucceeds(
      setDoc(
        as(playerUid),
        setBy(playerUid, { ask: { id: "ask-1", text: "Every day at 8", problem: null } }),
      ),
    );
  });
});
