import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, cribPath, hostedClaim, mainPlanId } from "@punktown/models";

import {
  cribId,
  newCrib,
  newCritter,
  newMembership,
  seed,
  seedCrib,
  tomorrow,
  yesterday,
} from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

describe("cribs", () => {
  const environment = useRulesTestEnvironment();

  it("founds a crib together with its owner's membership", async () => {
    const db = signedInAs(environment(), ownerUid).firestore();
    const batch = writeBatch(db);

    batch.set(doc(db, cribPath(cribId)), newCrib(ownerUid));
    batch.set(
      doc(db, cribChildPath(cribId, "members", ownerUid)),
      newMembership(ownerUid, "owner"),
    );

    await assertSucceeds(batch.commit());
    await assertSucceeds(getDoc(doc(db, cribPath(cribId))));
  });

  it("founds a crib with its plan, critters and tasks in the same batch", async () => {
    const db = signedInAs(environment(), ownerUid).firestore();
    const batch = writeBatch(db);

    batch.set(doc(db, cribPath(cribId)), newCrib(ownerUid));
    batch.set(
      doc(db, cribChildPath(cribId, "members", ownerUid)),
      newMembership(ownerUid, "owner"),
    );
    batch.set(doc(db, cribChildPath(cribId, "plans", mainPlanId)), {
      land: {},
      blocks: {},
      paths: {},
      nodes: {},
      walls: {},
      openings: {},
      nextId: 1,
      updatedBy: ownerUid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, cribChildPath(cribId, "critters", "pip")), newCritter());

    await assertSucceeds(batch.commit());
  });

  it("refuses to found a crib again over one that already stands", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), ownerUid).firestore();
    const batch = writeBatch(db);

    batch.set(doc(db, cribPath(cribId)), newCrib(ownerUid));
    batch.set(
      doc(db, cribChildPath(cribId, "members", ownerUid)),
      newMembership(ownerUid, "owner"),
    );
    await assertFails(batch.commit());
  });

  it("refuses to fill a crib for someone who is not joining it", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), strangerUid).firestore();
    const batch = writeBatch(db);

    batch.set(doc(db, cribChildPath(cribId, "critters", "intruder")), newCritter());
    await assertFails(batch.commit());
  });

  it("refuses to found a hosted crib for someone without a subscription", async () => {
    const db = signedInAs(environment(), ownerUid).firestore();
    const batch = writeBatch(db);

    batch.set(doc(db, cribPath(cribId)), { ...newCrib(ownerUid), hosting: "hosted" });
    batch.set(
      doc(db, cribChildPath(cribId, "members", ownerUid)),
      newMembership(ownerUid, "owner"),
    );
    await assertFails(batch.commit());
  });

  it("refuses a crib with nobody in it, or founded in someone else's name", async () => {
    const db = signedInAs(environment(), ownerUid).firestore();
    const alone = writeBatch(db);

    alone.set(doc(db, cribPath(cribId)), newCrib(ownerUid));
    await assertFails(alone.commit());

    const forged = writeBatch(db);

    forged.set(doc(db, cribPath(cribId)), newCrib(strangerUid));
    forged.set(
      doc(db, cribChildPath(cribId, "members", ownerUid)),
      newMembership(ownerUid, "owner"),
    );
    await assertFails(forged.commit());
  });

  it("shows a crib only to its members", async () => {
    await seedCrib(environment());

    await assertSucceeds(
      getDoc(doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId))),
    );
    await assertFails(
      getDoc(doc(signedInAs(environment(), strangerUid).firestore(), cribPath(cribId))),
    );
  });

  it("lets any member set the clock, stamped by the server", async () => {
    await seedCrib(environment());
    const crib = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const now = serverTimestamp();

    await assertSucceeds(
      updateDoc(crib, { clock: { minute: 600, speed: "pause", setAt: now, keptAt: now } }),
    );
    await assertFails(
      updateDoc(crib, {
        clock: { minute: 600, speed: "play", setAt: Timestamp.fromMillis(0), keptAt: now },
      }),
    );
    await assertFails(
      updateDoc(crib, { clock: { minute: 600, speed: "play", setAt: now, keptAt: yesterday } }),
    );
    // Nothing makes an agent work faster, so neither does the clock.
    await assertFails(
      updateDoc(crib, { clock: { minute: 600, speed: "fast", setAt: now, keptAt: now } }),
    );
  });

  it("lets any member keep the clock running, but only by moving its stamp on", async () => {
    await seedCrib(environment());
    const crib = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const kept = { minute: 580, speed: "play", setAt: yesterday };

    await assertSucceeds(updateDoc(crib, { clock: { ...kept, keptAt: serverTimestamp() } }));
    await assertFails(updateDoc(crib, { clock: { ...kept, keptAt: tomorrow } }));
    await assertFails(
      updateDoc(crib, { clock: { ...kept, minute: 9000, keptAt: serverTimestamp() } }),
    );
  });

  it("lets only the owner choose where the crib runs, and hosting only on a subscription", async () => {
    await seedCrib(environment());
    const player = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const owner = doc(signedInAs(environment(), ownerUid).firestore(), cribPath(cribId));
    const subscriber = doc(
      environment()
        .authenticatedContext(ownerUid, { [hostedClaim]: true })
        .firestore(),
      cribPath(cribId),
    );

    await assertFails(updateDoc(player, { hosting: "hosted" }));
    await assertFails(updateDoc(owner, { hosting: "hosted" }));
    await assertSucceeds(updateDoc(subscriber, { hosting: "hosted" }));
    await assertSucceeds(updateDoc(owner, { name: "Still hosted" }));
    await assertSucceeds(updateDoc(owner, { hosting: "local" }));
  });

  it("lets only the owner say whose daylight the crib follows, as a time zone's name", async () => {
    await seedCrib(environment());
    const player = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const owner = doc(signedInAs(environment(), ownerUid).firestore(), cribPath(cribId));

    await assertFails(updateDoc(player, { timeZone: "Asia/Tokyo" }));
    await assertSucceeds(updateDoc(owner, { timeZone: "Asia/Tokyo" }));
    await assertFails(updateDoc(owner, { timeZone: "Far/Away".repeat(10) }));
    await assertFails(updateDoc(owner, { timeZone: 9 }));
  });

  it("lets the owner bring a crib from before hosting and time zones up to date", async () => {
    const legacy = newCrib(ownerUid);
    delete legacy.hosting;
    delete legacy.timeZone;
    await seedCrib(environment());
    await seed(environment(), {
      [cribPath(cribId)]: {
        ...legacy,
        createdAt: yesterday,
        clock: { minute: 580, speed: "play", setAt: yesterday },
      },
    });
    const clock = {
      minute: 600,
      speed: "play",
      setAt: serverTimestamp(),
      keptAt: serverTimestamp(),
    };
    const player = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const owner = doc(signedInAs(environment(), ownerUid).firestore(), cribPath(cribId));

    const timeZone = "Europe/London";

    await assertFails(updateDoc(player, { hosting: "local", timeZone, clock }));
    await assertFails(updateDoc(owner, { hosting: "hosted", timeZone, clock }));
    await assertFails(updateDoc(owner, { hosting: "local", clock }));
    await assertSucceeds(updateDoc(owner, { hosting: "local", timeZone, clock }));
  });

  it("lets only the owner limit how long a task may run, in whole minutes up to a day", async () => {
    await seedCrib(environment());
    const player = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const owner = doc(signedInAs(environment(), ownerUid).firestore(), cribPath(cribId));

    await assertFails(updateDoc(player, { taskLimitMinutes: 60 }));
    await assertSucceeds(updateDoc(owner, { taskLimitMinutes: 60 }));
    await assertFails(updateDoc(player, { taskLimitMinutes: null }));
    await assertSucceeds(updateDoc(owner, { taskLimitMinutes: null }));
    await assertFails(updateDoc(owner, { taskLimitMinutes: 0 }));
    await assertFails(updateDoc(owner, { taskLimitMinutes: 1.5 }));
    await assertFails(updateDoc(owner, { taskLimitMinutes: 24 * 60 + 1 }));
    await assertFails(updateDoc(owner, { taskLimitMinutes: "60" }));
  });

  it("lets whoever keeps the clock give a crib from before task limits none", async () => {
    const legacy = newCrib(ownerUid);
    delete legacy.taskLimitMinutes;
    await seedCrib(environment());
    await seed(environment(), {
      [cribPath(cribId)]: {
        ...legacy,
        createdAt: yesterday,
        clock: { minute: 580, speed: "play", setAt: yesterday, keptAt: yesterday },
      },
    });
    const player = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const kept = { minute: 580, speed: "play", setAt: yesterday, keptAt: serverTimestamp() };

    await assertFails(updateDoc(player, { clock: kept }));
    await assertFails(updateDoc(player, { clock: kept, taskLimitMinutes: 60 }));
    await assertSucceeds(updateDoc(player, { clock: kept, taskLimitMinutes: null }));
  });

  it("lets only the owner choose whether accepted work's pull request is merged", async () => {
    await seedCrib(environment());
    const player = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const owner = doc(signedInAs(environment(), ownerUid).firestore(), cribPath(cribId));

    await assertFails(updateDoc(player, { mergeOnAccept: true }));
    await assertSucceeds(updateDoc(owner, { mergeOnAccept: true }));
    await assertFails(updateDoc(player, { mergeOnAccept: false }));
    await assertSucceeds(updateDoc(owner, { mergeOnAccept: false }));
    await assertFails(updateDoc(owner, { mergeOnAccept: "yes" }));
    await assertFails(updateDoc(owner, { mergeOnAccept: null }));
  });

  it("lets whoever keeps the clock give a crib from before merging accepted work none", async () => {
    const legacy = newCrib(ownerUid);
    delete legacy.mergeOnAccept;
    delete legacy.taskLimitMinutes;
    await seedCrib(environment());
    await seed(environment(), {
      [cribPath(cribId)]: {
        ...legacy,
        createdAt: yesterday,
        clock: { minute: 580, speed: "play", setAt: yesterday, keptAt: yesterday },
      },
    });
    const player = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const kept = { minute: 580, speed: "play", setAt: yesterday, keptAt: serverTimestamp() };

    await assertFails(updateDoc(player, { clock: kept, taskLimitMinutes: null }));
    await assertFails(
      updateDoc(player, { clock: kept, taskLimitMinutes: null, mergeOnAccept: true }),
    );
    await assertSucceeds(
      updateDoc(player, { clock: kept, taskLimitMinutes: null, mergeOnAccept: false }),
    );
  });

  it("leaves renaming and deleting to the owner", async () => {
    await seedCrib(environment());
    const player = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const owner = doc(signedInAs(environment(), ownerUid).firestore(), cribPath(cribId));

    await assertFails(updateDoc(player, { name: "Mine now" }));
    await assertFails(updateDoc(owner, { ownerUid: playerUid }));
    await assertSucceeds(updateDoc(owner, { name: "Bramble Hollow" }));
    await assertFails(deleteDoc(player));
    await assertSucceeds(deleteDoc(owner));
  });
});
