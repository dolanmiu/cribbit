import { afterEach, describe, expect, it, vi } from "vitest";

import { startingPurse } from "@cribbit/crib/firestore";
import { emptyPlan } from "@cribbit/crib/ground";
import { db, firestore, resetFirestore } from "@cribbit/crib/testing/fakeFirestore";
import { seedCrib, storedAt } from "@cribbit/crib/testing/seedCrib";
import { acornSettings } from "@cribbit/models";

import { pip } from "../../account/fakeAccounts.test-utils";
import { built, p, wallBetween } from "../../building/planFixtures.test-utils";
import { createFirestoreCribStore } from "./firestoreCribStore";
import { watchCrib } from "./watchCrib.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("@cribbit/crib/testing/fakeFirestore")).firestore.module,
);

afterEach(resetFirestore);

/** Pip's membership of a crib, joined at `joinedMs`. */
const member = (role: "owner" | "player", joinedMs: number) => ({
  uid: pip.uid,
  role,
  displayName: pip.displayName,
  photoUrl: null,
  joinedAt: storedAt(joinedMs),
  invite: role === "owner" ? null : "invite-1",
});

/** What a crib nobody has furnished or worked in yet has none of. */
const bare = Object.fromEntries(
  "furniture hooks keepsakes tanks sheets chats consults schedules freeWills memories views"
    .split(" ")
    .map((part) => [part, []]),
);

describe("createFirestoreCribStore", () => {
  it("founds a crib on someone's first visit, and opens the same one after", async () => {
    const store = createFirestoreCribStore(db);
    const cribId = await store.openCrib(pip, null);

    expect(cribId).toBe(pip.uid);
    expect(firestore.docs.get(`cribs/${pip.uid}`)).toMatchObject({
      ownerUid: pip.uid,
      clock: { speed: "play" },
    });
    expect(firestore.docs.get(`cribs/${pip.uid}/members/${pip.uid}`)).toMatchObject({
      role: "owner",
      invite: null,
    });
    expect(await store.openCrib(pip, null)).toBe(pip.uid);
  });

  it("opens the crib another tab founded first, when its own founding is refused", async () => {
    firestore.commits.before = () => {
      firestore.docs.set(`cribs/elsewhere/members/${pip.uid}`, member("player", 1_000));
      throw new Error("permission-denied");
    };

    expect(await createFirestoreCribStore(db).openCrib(pip, null)).toBe("elsewhere");
  });

  it("opens the crib asked for while they're still in it, and otherwise their own", async () => {
    firestore.docs.set(`cribs/clovers/members/${pip.uid}`, member("player", 1_000));
    firestore.docs.set(`cribs/${pip.uid}/members/${pip.uid}`, member("owner", 2_000));
    const store = createFirestoreCribStore(db);

    expect(await store.openCrib(pip, "clovers")).toBe("clovers");
    expect(await store.openCrib(pip, "left-long-ago")).toBe(pip.uid);
    expect(await store.openCrib(pip, null)).toBe(pip.uid);
  });

  it("opens the crib someone joined first when they have none of their own", async () => {
    firestore.docs.set(`cribs/later/members/${pip.uid}`, member("player", 2_000));
    firestore.docs.set(`cribs/first/members/${pip.uid}`, member("player", 1_000));

    expect(await createFirestoreCribStore(db).openCrib(pip, null)).toBe("first");
    expect(firestore.docs.has(`cribs/${pip.uid}`)).toBe(false);
  });

  it("founds a crib of their own for someone so far only invited into others", async () => {
    firestore.docs.set(`cribs/clovers/members/${pip.uid}`, member("player", 1_000));
    const store = createFirestoreCribStore(db);

    expect(await store.foundCrib(pip)).toBe(pip.uid);
    expect(firestore.docs.get(`cribs/${pip.uid}`)).toMatchObject({ ownerUid: pip.uid });
    expect(await store.openCrib(pip, null)).toBe(pip.uid);
  });

  it("renames the crib", async () => {
    seedCrib("crib-1");

    await createFirestoreCribStore(db).renameCrib("crib-1", "Thistle Hollow");

    expect(firestore.docs.get("cribs/crib-1")).toMatchObject({ name: "Thistle Hollow" });
  });

  it("reports who is in the crib, its owner first and the rest as they joined", async () => {
    seedCrib("crib-1");
    const joined = (uid: string, role: "owner" | "player", joinedMs: number) =>
      firestore.docs.set(`cribs/crib-1/members/${uid}`, {
        uid,
        role,
        displayName: uid,
        photoUrl: null,
        joinedAt: storedAt(joinedMs),
        invite: null,
      });

    joined("clover", "player", 3_000);
    joined("owner", "owner", 2_000);
    joined("bramble", "player", 1_000);
    const { latest, stop } = watchCrib("crib-1");

    expect(latest()?.members.map(({ uid }) => uid)).toEqual(["owner", "bramble", "clover"]);
    expect(latest()?.members[1]).toEqual({
      uid: "bramble",
      role: "player",
      displayName: "bramble",
      photoUrl: null,
      joinedAtMs: 1_000,
    });
    stop();
  });

  it("gives up when the crib can neither be founded nor found", async () => {
    firestore.commits.before = () => {
      throw new Error("unavailable");
    };

    await expect(createFirestoreCribStore(db).openCrib(pip, null)).rejects.toThrow("unavailable");
  });

  it("reports the whole crib once every part has arrived, then on every change", async () => {
    const { store, latest, stop } = watchCrib(
      await createFirestoreCribStore(db).openCrib(pip, null),
    );

    expect(latest()).toMatchObject({
      cribId: pip.uid,
      ownerUid: pip.uid,
      hosting: "local",
      clock: { speed: "play", setAtMs: firestore.stampedAt, keptAtMs: firestore.stampedAt },
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      runners: [],
      plan: emptyPlan,
      boards: { layouts: [], cards: [] },
      ...bare,
    });
    expect(latest()?.critters.map((critter) => critter.name)).toEqual(["Bramble", "Clover", "Pip"]);
    expect(latest()?.tasks).toHaveLength(3);

    await store.setClock(pip.uid, { minute: 700, speed: "pause" });

    expect(latest()?.clock).toEqual({
      minute: 700,
      speed: "pause",
      setAtMs: firestore.stampedAt,
      keptAtMs: firestore.stampedAt,
    });

    await store.setHosting(pip.uid, "hosted");

    expect(latest()?.hosting).toBe("hosted");

    await store.setTimeZone(pip.uid, "Pacific/Auckland");

    expect(latest()?.timeZone).toBe("Pacific/Auckland");

    await store.setTaskLimit(pip.uid, 60);

    expect(latest()?.taskLimitMinutes).toBe(60);
    stop();
  });

  it("answers a critter's question once, and only the question asked", async () => {
    const store = createFirestoreCribStore(db);
    const cribId = await store.openCrib(pip, null);
    const pipPath = `cribs/${cribId}/critters/pip`;
    const question = {
      id: "q1",
      action: "Run npm test",
      detail: null,
      canOnce: true,
      canAlways: false,
      answer: null,
    };
    firestore.docs.set(pipPath, { ...firestore.docs.get(pipPath), question });

    await store.answerQuestion(cribId, "pip", "an-earlier-one", "no", pip.uid);
    expect(firestore.docs.get(pipPath)?.question).toEqual(question);

    await store.answerQuestion(cribId, "pip", "q1", "once", pip.uid);
    await store.answerQuestion(cribId, "pip", "q1", "no", pip.uid);
    expect(firestore.docs.get(pipPath)?.question).toEqual({ ...question, answer: "once" });
  });

  it("says when the crib it is watching is gone", () => {
    const { errors } = watchCrib("missing");

    expect(errors).toEqual([new Error("This crib no longer exists.")]);
  });

  it("replays each building gesture on the plan as it is stored", async () => {
    const { store, latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip, null));
    const walls = built([p(0, 0), p(4, 0)]);
    const wall = wallBetween(walls, p(0, 0), p(4, 0));

    await store.editPlan(pip.uid, pip.uid, { type: "buildWalls", paths: [[p(0, 0), p(4, 0)]] });
    const nextId = latest()?.plan.nextId;
    await store.editPlan(pip.uid, pip.uid, {
      type: "fitOpening",
      id: "o99",
      wall,
      kind: "door",
      offset: 2,
    });

    expect(Object.keys(latest()?.plan.openings ?? {})).toEqual([`o${nextId}`]);
    expect(firestore.docs.get(`cribs/${pip.uid}/plans/main`)).toMatchObject({ updatedBy: pip.uid });
  });

  it("says what each gesture changed, and puts it back only while nobody has built over it", async () => {
    const store = createFirestoreCribStore(db);
    const cribId = await store.openCrib(pip, null);
    const stored = () => firestore.docs.get(`cribs/${cribId}/plans/main`);

    const change = await store.editPlan(cribId, pip.uid, {
      type: "buildWalls",
      paths: [[p(0, 0), p(4, 0)]],
    });

    expect(change.before).toEqual(emptyPlan);
    expect(Object.keys(change.after.walls)).toHaveLength(1);

    expect(await store.restorePlan(cribId, pip.uid, change.after, change.before)).toBe(true);
    expect(stored()).toMatchObject({ walls: {}, nextId: change.after.nextId, updatedBy: pip.uid });

    // The wall is gone now, so taking it back again would undo nothing of the player's own.
    expect(await store.restorePlan(cribId, pip.uid, change.after, change.before)).toBe(false);
    expect(await store.restorePlan(cribId, pip.uid, change.before, change.after)).toBe(true);
    expect(Object.keys(stored()?.walls ?? {})).toHaveLength(1);
  });

  it("starts from an empty plan if the stored one is missing", async () => {
    const store = createFirestoreCribStore(db);

    await store.editPlan("bare", pip.uid, { type: "buildWalls", paths: [[p(0, 0), p(4, 0)]] });

    expect(Object.keys(firestore.docs.get("cribs/bare/plans/main")?.walls ?? {})).toHaveLength(1);
  });

  it("buys, moves and puts away furniture, paying for each piece and getting it back", async () => {
    const { store, latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip, null));
    const { starting } = acornSettings;

    expect(latest()?.purse).toEqual({ acorns: starting, stored: false });

    await store.placeFurniture(
      pip.uid,
      pip.uid,
      { id: "f1", kind: "bed", at: p(1, 5), rotation: 0 },
      latest()!.purse,
      600,
    );

    expect(latest()?.furniture).toEqual([{ id: "f1", kind: "bed", at: p(1, 5), rotation: 0 }]);
    expect(firestore.docs.get(`cribs/${pip.uid}/furniture/f1`)).toMatchObject({
      placedBy: pip.uid,
    });
    expect(latest()?.purse).toEqual({ acorns: starting - 40, stored: true });
    expect(firestore.docs.get(`cribs/${pip.uid}/purses/main`)).toMatchObject({
      change: { kind: "bought", id: "f1" },
      changedBy: pip.uid,
    });

    await store.moveFurniture(pip.uid, "f1", { at: p(-2, 3), rotation: Math.PI });

    expect(latest()?.furniture).toEqual([
      { id: "f1", kind: "bed", at: p(-2, 3), rotation: Math.PI },
    ]);

    await store.placeFurniture(
      pip.uid,
      pip.uid,
      { id: "f2", kind: "rug", at: p(3, 5), rotation: 0 },
      latest()!.purse,
      600,
    );

    expect(latest()?.purse.acorns).toBe(starting - 55);

    await store.removeFurniture(pip.uid, "f1", pip.uid);

    expect(latest()?.furniture.map(({ id }) => id)).toEqual(["f2"]);
    expect(latest()?.purse.acorns).toBe(starting - 15);
  });

  it("sets a tank up freshly kept as it's bought, and keeps it as players tend it", async () => {
    const { store, latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip, null));

    await store.placeFurniture(
      pip.uid,
      pip.uid,
      { id: "t1", kind: "aquarium", at: p(1, 5), rotation: 0 },
      latest()!.purse,
      600,
    );

    const bought = { furnitureId: "t1", tendedAt: 600, cleanedAt: 600 };

    expect(latest()?.tanks).toEqual([bought]);

    await store.keepTank(pip.uid, pip.uid, "t1", "tend", 900, bought);

    expect(latest()?.tanks).toEqual([{ ...bought, tendedAt: 900 }]);
    expect(firestore.docs.get(`cribs/${pip.uid}/tanks/t1`)).toMatchObject({ keptBy: pip.uid });
  });

  it("hears the crib's tallies, and puts a treasure out and away without touching the purse", async () => {
    const { store, latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip, null));
    const gnome = { id: "garden-gnome", kind: "garden-gnome", at: p(1, 5), rotation: 0 } as const;

    expect(latest()?.tallies).toEqual({ done: 0, lookedOver: 0, last: null, stored: false });

    firestore.docs.set(`cribs/${pip.uid}/tallies/main`, {
      done: 10,
      lookedOver: 0,
      change: { kind: "done", id: "t10" },
    });
    await store.placeFurniture(pip.uid, pip.uid, gnome, latest()!.purse, 600);

    expect(latest()?.tallies).toEqual({
      done: 10,
      lookedOver: 0,
      last: { kind: "done", taskId: "t10" },
      stored: true,
    });
    expect(latest()?.furniture).toEqual([gnome]);

    await store.removeFurniture(pip.uid, "garden-gnome", pip.uid);

    expect(latest()?.furniture).toEqual([]);
    expect(firestore.docs.get(`cribs/${pip.uid}/purses/main`)).toBeUndefined();
  });

  it("shows what agents wire up on the furniture, and clears it when the piece goes", async () => {
    const { store, latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip, null));

    await store.placeFurniture(
      pip.uid,
      pip.uid,
      { id: "c1", kind: "calendar", at: p(1, 5), rotation: 0 },
      startingPurse,
      600,
    );
    firestore.docs.set(`cribs/${pip.uid}/hooks/c1_today`, {
      furnitureId: "c1",
      hook: "today",
      value: "Stand-up at 10",
      wiring: "Google Calendar",
      everyMinutes: 0,
      critterId: "pip",
      setBy: pip.uid,
      setAt: { toMillis: () => 9000 },
    });
    await store.moveFurniture(pip.uid, "c1", { at: p(1, 6), rotation: 0 });

    expect(latest()?.hooks).toEqual([
      {
        furnitureId: "c1",
        hook: "today",
        value: "Stand-up at 10",
        wiring: "Google Calendar",
        everyMinutes: 0,
        critterId: "pip",
        setAtMs: 9000,
      },
    ]);

    await store.removeFurniture(pip.uid, "c1", pip.uid);

    expect(latest()?.hooks).toEqual([]);
  });

  it("leaves out a piece of a kind this build doesn't sell, rather than drawing it wrong", async () => {
    const { latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip, null));

    firestore.docs.set(`cribs/${pip.uid}/furniture/b`, {
      kind: "hot-tub",
      at: p(0, 4),
      rotation: 0,
    });
    firestore.docs.set(`cribs/${pip.uid}/furniture/a`, { kind: "rug", at: p(0, 6), rotation: 0 });
    await createFirestoreCribStore(db).moveFurniture(pip.uid, "a", { at: p(0, 7), rotation: 0 });

    expect(latest()?.furniture.map(({ kind }) => kind)).toEqual(["rug"]);
  });
});
