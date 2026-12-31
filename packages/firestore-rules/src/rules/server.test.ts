import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, cribPath, mainPlanId, runnerSettings } from "@punktown/models";

import {
  cribId,
  newCrib,
  newCritter,
  newLease,
  newRunner,
  runningRunner,
  seed,
  seedCrib,
  yesterday,
} from "../fixtures";
import {
  ownerUid,
  playerUid,
  serverUid,
  signedInAs,
  signedInAsServer,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const runner = (id: string): string => cribChildPath(cribId, "runners", id);
const critter = cribChildPath(cribId, "critters", "pip");
const lease = cribChildPath(cribId, "leases", "pip");

/** The server's runner as it first writes itself into a crib. */
const newServerRunner = () => ({
  ...newRunner(serverUid),
  displayName: "PunkTown",
  kind: "server",
  capacity: runnerSettings.serverCapacity,
});

/** The crib with its owner and a player, hosted unless said otherwise, with Pip in it. */
const seedHosted = async (
  environment: Parameters<typeof seedCrib>[0],
  hosting: "hosted" | "local" = "hosted",
): Promise<void> => {
  await seedCrib(environment);
  await seed(environment, {
    [cribPath(cribId)]: {
      ...newCrib(ownerUid),
      hosting,
      createdAt: yesterday,
      clock: { minute: 580, speed: "play", setAt: yesterday, keptAt: yesterday },
    },
    [critter]: { ...newCritter(), createdAt: yesterday },
  });
};

describe("PunkTown's server", () => {
  const environment = useRulesTestEnvironment();

  it("finds the hosted cribs, and sees no other", async () => {
    await seedHosted(environment());
    await seed(environment(), {
      [cribPath("crib-local")]: { ...newCrib(ownerUid), createdAt: yesterday },
    });
    const server = signedInAsServer(environment()).firestore();
    const player = signedInAs(environment(), playerUid).firestore();
    const hosted = (db: typeof server) =>
      query(collection(db, "cribs"), where("hosting", "==", "hosted"));

    await assertSucceeds(getDocs(hosted(server)));
    await assertSucceeds(getDoc(doc(server, cribPath(cribId))));
    await assertFails(getDocs(collection(server, "cribs")));
    await assertFails(getDoc(doc(server, cribPath("crib-local"))));
    await assertFails(getDocs(hosted(player)));
  });

  it("keeps a hosted crib's clock running, but never sets it or changes anything else", async () => {
    await seedHosted(environment());
    const crib = doc(signedInAsServer(environment()).firestore(), cribPath(cribId));
    const now = serverTimestamp();

    await assertSucceeds(
      updateDoc(crib, { clock: { minute: 580, speed: "play", setAt: yesterday, keptAt: now } }),
    );
    // Started again where it stopped, at the speed it ran at.
    await assertSucceeds(
      updateDoc(crib, { clock: { minute: 640, speed: "play", setAt: now, keptAt: now } }),
    );
    await assertFails(
      updateDoc(crib, { clock: { minute: 640, speed: "pause", setAt: now, keptAt: now } }),
    );
    await assertFails(updateDoc(crib, { name: "Renamed by the server" }));
    await assertFails(updateDoc(crib, { timeZone: "UTC" }));
    await assertFails(updateDoc(crib, { hosting: "local" }));
    await assertFails(updateDoc(crib, { taskLimitMinutes: 60 }));
  });

  it("keeps a hosted crib from before task limits running, giving it none", async () => {
    await seedHosted(environment());
    const legacy = newCrib(ownerUid);
    delete legacy.taskLimitMinutes;
    await seed(environment(), {
      [cribPath(cribId)]: {
        ...legacy,
        hosting: "hosted",
        createdAt: yesterday,
        clock: { minute: 580, speed: "play", setAt: yesterday, keptAt: yesterday },
      },
    });
    const crib = doc(signedInAsServer(environment()).firestore(), cribPath(cribId));
    const kept = { minute: 580, speed: "play", setAt: yesterday, keptAt: serverTimestamp() };

    await assertFails(updateDoc(crib, { clock: kept, taskLimitMinutes: 60 }));
    await assertSucceeds(updateDoc(crib, { clock: kept, taskLimitMinutes: null }));
  });

  it("leaves a local crib's clock alone", async () => {
    await seedHosted(environment(), "local");
    const crib = doc(signedInAsServer(environment()).firestore(), cribPath(cribId));

    await assertFails(
      updateDoc(crib, {
        clock: { minute: 580, speed: "play", setAt: yesterday, keptAt: serverTimestamp() },
      }),
    );
  });

  it("runs a hosted crib through a server runner, which nobody else may claim to be", async () => {
    await seedHosted(environment());
    const server = signedInAsServer(environment()).firestore();
    const player = signedInAs(environment(), playerUid).firestore();

    await assertSucceeds(setDoc(doc(server, runner("server-1")), newServerRunner()));
    await assertSucceeds(getDocs(collection(server, cribChildPath(cribId, "runners"))));
    await assertSucceeds(
      updateDoc(doc(server, runner("server-1")), { heartbeatAt: serverTimestamp() }),
    );
    await assertFails(
      setDoc(doc(server, runner("server-2")), { ...newServerRunner(), kind: "browser" }),
    );
    await assertFails(
      setDoc(doc(player, runner("tab-1")), { ...newRunner(playerUid), kind: "server" }),
    );
  });

  it("can't run a local crib, but can always take its own runner away", async () => {
    await seedHosted(environment(), "local");
    await seed(environment(), { [runner("server-1")]: runningRunner(serverUid, 10) });
    const server = signedInAsServer(environment()).firestore();

    await assertFails(setDoc(doc(server, runner("server-2")), newServerRunner()));
    await assertFails(
      updateDoc(doc(server, runner("server-1")), { heartbeatAt: serverTimestamp() }),
    );
    await assertFails(getDocs(collection(server, cribChildPath(cribId, "critters"))));
    await assertSucceeds(deleteDoc(doc(server, runner("server-1"))));
  });

  it("claims a hosted crib's critters and changes only what they're doing", async () => {
    await seedHosted(environment());
    await seed(environment(), {
      [runner("server-1")]: { ...runningRunner(serverUid, 10), kind: "server" },
    });
    const server = signedInAsServer(environment()).firestore();

    await assertSucceeds(getDocs(collection(server, cribChildPath(cribId, "tasks"))));
    await assertFails(updateDoc(doc(server, critter), { activity: null }));
    await assertSucceeds(setDoc(doc(server, lease), newLease("server-1", serverUid)));
    await assertSucceeds(updateDoc(doc(server, critter), { activity: null, status: "complete" }));
    await assertSucceeds(updateDoc(doc(server, critter), { workingAt: "kanban-1" }));
    await assertFails(updateDoc(doc(server, critter), { status: "napping" }));
    await assertFails(updateDoc(doc(server, critter), { name: "Renamed" }));
    await assertFails(
      setDoc(doc(server, cribChildPath(cribId, "tasks", "task-1")), {
        title: "Not the server's to give",
      }),
    );
    await assertFails(getDoc(doc(server, cribChildPath(cribId, "plans", mainPlanId))));
    await assertFails(getDoc(doc(server, cribChildPath(cribId, "members", ownerUid))));
  });
});
