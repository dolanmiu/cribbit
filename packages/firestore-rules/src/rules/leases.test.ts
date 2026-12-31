import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, runnerSettings } from "@punktown/models";

import {
  cribId,
  newCritter,
  newLease,
  runningRunner,
  seed,
  seedCrib,
  withoutHome,
  yesterday,
} from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const lease = cribChildPath(cribId, "leases", "pip");
const critter = cribChildPath(cribId, "critters", "pip");
const runner = (id: string): string => cribChildPath(cribId, "runners", id);
const gone = runnerSettings.staleAfterSeconds + 30;

/** A crib with Pip in it, the owner's runner and the player's, both beating. */
const seedRunners = async (environment: Parameters<typeof seedCrib>[0]): Promise<void> => {
  await seedCrib(environment);
  await seed(environment, {
    [critter]: { ...newCritter(), createdAt: yesterday },
    [runner("owner-tab")]: runningRunner(ownerUid, 10),
    [runner("player-tab")]: runningRunner(playerUid, 10),
    [runner("player-old")]: runningRunner(playerUid, gone),
  });
};

describe("leases", () => {
  const environment = useRulesTestEnvironment();

  it("lets a member claim a free critter for one of their own live runners", async () => {
    await seedRunners(environment());
    const player = signedInAs(environment(), playerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();

    await assertFails(setDoc(doc(player, lease), newLease("owner-tab", playerUid)));
    await assertFails(setDoc(doc(player, lease), newLease("owner-tab", ownerUid)));
    await assertFails(setDoc(doc(player, lease), newLease("player-old", playerUid)));
    await assertFails(setDoc(doc(player, lease), newLease("nobody", playerUid)));
    await assertFails(
      setDoc(
        doc(player, cribChildPath(cribId, "leases", "ghost")),
        newLease("player-tab", playerUid),
      ),
    );
    await assertFails(setDoc(doc(stranger, lease), newLease("player-tab", strangerUid)));
    await assertSucceeds(setDoc(doc(player, lease), newLease("player-tab", playerUid)));
    await assertSucceeds(getDoc(doc(player, lease)));
    await assertFails(getDoc(doc(stranger, lease)));
  });

  it("runs a critter only on a runner with the same home", async () => {
    await seedRunners(environment());
    const fern = cribChildPath(cribId, "critters", "fern");
    const fernLease = cribChildPath(cribId, "leases", "fern");
    await seed(environment(), {
      [fern]: { ...newCritter(), home: "checkout-a", createdAt: yesterday },
      [runner("player-terminal")]: { ...runningRunner(playerUid, 10), home: "checkout-a" },
      [runner("player-elsewhere")]: { ...runningRunner(playerUid, 10), home: "checkout-b" },
    });
    const player = signedInAs(environment(), playerUid).firestore();

    await assertFails(setDoc(doc(player, fernLease), newLease("player-tab", playerUid)));
    await assertFails(setDoc(doc(player, fernLease), newLease("player-elsewhere", playerUid)));
    await assertFails(setDoc(doc(player, lease), newLease("player-terminal", playerUid)));
    await assertSucceeds(setDoc(doc(player, fernLease), newLease("player-terminal", playerUid)));
  });

  it("counts a critter or runner stored before homes as having none", async () => {
    await seedRunners(environment());
    await seed(environment(), {
      [critter]: { ...withoutHome(newCritter()), createdAt: yesterday },
      [runner("player-old-tab")]: withoutHome(runningRunner(playerUid, 10)),
    });
    const player = signedInAs(environment(), playerUid).firestore();

    await assertSucceeds(setDoc(doc(player, lease), newLease("player-old-tab", playerUid)));
  });

  it("refuses to take a critter from a runner that is still beating", async () => {
    await seedRunners(environment());
    await seed(environment(), {
      [lease]: { ...newLease("owner-tab", ownerUid), since: yesterday },
    });
    const player = signedInAs(environment(), playerUid).firestore();

    await assertFails(setDoc(doc(player, lease), newLease("player-tab", playerUid)));
    await assertFails(deleteDoc(doc(player, lease)));
    await assertSucceeds(deleteDoc(doc(signedInAs(environment(), ownerUid).firestore(), lease)));
  });

  it("lets anyone take over or clear a lease whose runner stopped beating or is gone", async () => {
    await seedRunners(environment());
    await seed(environment(), {
      [lease]: { ...newLease("player-old", playerUid), since: yesterday },
      [cribChildPath(cribId, "leases", "fern")]: {
        ...newLease("vanished", playerUid),
        since: yesterday,
      },
      [cribChildPath(cribId, "critters", "fern")]: { ...newCritter(), createdAt: yesterday },
    });
    const owner = signedInAs(environment(), ownerUid).firestore();

    await assertSucceeds(setDoc(doc(owner, lease), newLease("owner-tab", ownerUid)));
    await assertSucceeds(deleteDoc(doc(owner, cribChildPath(cribId, "leases", "fern"))));
  });

  it("leaves what a held critter is doing to its runner, while letting anyone rename it", async () => {
    await seedRunners(environment());
    await seed(environment(), {
      [lease]: { ...newLease("owner-tab", ownerUid), since: yesterday },
    });
    const owner = doc(signedInAs(environment(), ownerUid).firestore(), critter);
    const player = doc(signedInAs(environment(), playerUid).firestore(), critter);
    const errand = {
      tool: "Google Calendar: List events",
      yard: null,
      spot: { x: 1.5, z: 4 },
      facing: Math.PI,
      seconds: 3.4,
      over: false,
      problem: null,
    };

    await assertFails(updateDoc(player, { status: "blocked" }));
    await assertFails(updateDoc(player, { "needs.minute": 600 }));
    await assertFails(updateDoc(player, { activity: "running" }));
    await assertFails(updateDoc(player, { workingAt: "kanban-1" }));
    await assertFails(updateDoc(player, { errand }));
    await assertFails(updateDoc(player, { quietSince: yesterday }));
    await assertSucceeds(updateDoc(player, { name: "Little Pip" }));
    await assertSucceeds(updateDoc(owner, { status: "blocked", "needs.minute": 600 }));
    await assertSucceeds(updateDoc(owner, { activity: "running", workingAt: "kanban-1" }));
    await assertFails(updateDoc(owner, { activity: "dancing" }));
    await assertFails(updateDoc(owner, { workingAt: 7 }));
    await assertSucceeds(updateDoc(owner, { errand, workingAt: "cal-1" }));
    await assertSucceeds(
      updateDoc(owner, { errand: { ...errand, storey: 2 }, workingAt: "cal-1" }),
    );
    await assertFails(updateDoc(owner, { errand: { ...errand, storey: -1 } }));
    await assertFails(updateDoc(owner, { errand: { ...errand, yard: "pond" } }));
    await assertFails(updateDoc(owner, { errand: { ...errand, given: "what it was asked" } }));
    await assertSucceeds(updateDoc(owner, { errand: { ...errand, over: true, problem: "No." } }));
    await assertSucceeds(updateDoc(owner, { errand: null, workingAt: null }));
    await assertSucceeds(updateDoc(owner, { quietSince: yesterday }));
    await assertSucceeds(updateDoc(owner, { quietSince: null }));
    await assertFails(updateDoc(owner, { quietSince: "a while" }));
  });

  it("lets anyone answer what a held critter's agent asks, once, as it was asked", async () => {
    const asked = {
      id: "q1",
      action: "Run npm test",
      detail: null,
      canOnce: true,
      canAlways: false,
      answer: null,
    };
    await seedRunners(environment());
    await seed(environment(), {
      [lease]: { ...newLease("owner-tab", ownerUid), since: yesterday },
      [critter]: { ...newCritter(), status: "blocked", question: asked, createdAt: yesterday },
    });
    const owner = doc(signedInAs(environment(), ownerUid).firestore(), critter);
    const player = doc(signedInAs(environment(), playerUid).firestore(), critter);
    const stranger = doc(signedInAs(environment(), strangerUid).firestore(), critter);

    await assertFails(updateDoc(player, { question: { ...asked, answer: "always" } }));
    await assertFails(updateDoc(player, { question: { ...asked, answer: "maybe" } }));
    await assertFails(updateDoc(player, { question: { ...asked, action: "Run anything" } }));
    await assertFails(updateDoc(player, { question: null }));
    await assertFails(updateDoc(player, { "question.answer": "once", status: "working" }));
    await assertFails(updateDoc(stranger, { "question.answer": "once" }));
    await assertSucceeds(updateDoc(player, { "question.answer": "once" }));
    await assertFails(updateDoc(player, { "question.answer": "no" }));
    await assertSucceeds(updateDoc(owner, { question: null, status: "working" }));
    await assertFails(updateDoc(player, { question: { ...asked, id: "q2" } }));
  });

  it("offers always only where the agent did, and nothing once no question waits", async () => {
    const asked = {
      id: "q1",
      action: "Edit the README",
      detail: null,
      canOnce: true,
      canAlways: true,
      answer: null,
    };
    await seedRunners(environment());
    await seed(environment(), {
      [lease]: { ...newLease("owner-tab", ownerUid), since: yesterday },
      [critter]: { ...newCritter(), status: "blocked", question: asked, createdAt: yesterday },
      [cribChildPath(cribId, "critters", "fern")]: { ...newCritter(), createdAt: yesterday },
      [cribChildPath(cribId, "leases", "fern")]: {
        ...newLease("owner-tab", ownerUid),
        since: yesterday,
      },
    });
    const player = signedInAs(environment(), playerUid).firestore();

    await assertSucceeds(updateDoc(doc(player, critter), { "question.answer": "always" }));
    await assertFails(
      updateDoc(doc(player, cribChildPath(cribId, "critters", "fern")), {
        question: { ...asked, answer: "once" },
      }),
    );
  });

  it("offers a one-off yes only where the agent did, and keeps what would run as asked", async () => {
    const asked = {
      id: "q1",
      action: "Run the tests",
      detail: "$ npm test",
      canOnce: false,
      canAlways: true,
      answer: null,
    };
    await seedRunners(environment());
    await seed(environment(), {
      [lease]: { ...newLease("owner-tab", ownerUid), since: yesterday },
      [critter]: { ...newCritter(), status: "blocked", question: asked, createdAt: yesterday },
    });
    const player = doc(signedInAs(environment(), playerUid).firestore(), critter);

    await assertFails(updateDoc(player, { "question.answer": "once" }));
    await assertFails(updateDoc(player, { question: { ...asked, detail: null, answer: "no" } }));
    await assertSucceeds(updateDoc(player, { "question.answer": "no" }));
  });

  it("lets anyone tend a critter whose runner has gone quiet", async () => {
    await seedRunners(environment());
    await seed(environment(), {
      [lease]: { ...newLease("player-old", playerUid), since: yesterday },
    });

    await assertSucceeds(
      updateDoc(doc(signedInAs(environment(), ownerUid).firestore(), critter), {
        status: "blocked",
      }),
    );
  });
});
