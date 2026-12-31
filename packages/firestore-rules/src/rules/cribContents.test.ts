import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, mainPlanId } from "@punktown/models";

import {
  cribId,
  newCritter,
  newPiece,
  newTask,
  seed,
  seedCrib,
  withoutHome,
  yesterday,
} from "../fixtures";
import {
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const critter = cribChildPath(cribId, "critters", "pip");

const plan = (updatedBy: string): Record<string, unknown> => ({
  land: { 88: true },
  blocks: { "88:0": "house teal" },
  paths: { 89: true },
  nodes: { n1: { id: "n1", at: { x: 0, z: 2 } } },
  walls: {},
  openings: {},
  nextId: 2,
  updatedBy,
  updatedAt: serverTimestamp(),
});

describe("what a town holds", () => {
  const environment = useRulesTestEnvironment();

  it("lets every member keep the critters, and nobody else see them", async () => {
    await seedCrib(environment());
    const player = signedInAs(environment(), playerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();

    await assertSucceeds(setDoc(doc(player, critter), newCritter()));
    await assertSucceeds(updateDoc(doc(player, critter), { status: "blocked" }));
    await assertSucceeds(getDocs(collection(player, cribChildPath(cribId, "critters"))));
    await assertFails(getDocs(collection(stranger, cribChildPath(cribId, "critters"))));
    await assertFails(
      setDoc(doc(stranger, cribChildPath(cribId, "critters", "intruder")), newCritter()),
    );
    await assertSucceeds(deleteDoc(doc(player, critter)));
  });

  it("holds a critter to its schema, nested needs and all", async () => {
    await seedCrib(environment());
    const ref = doc(signedInAs(environment(), playerUid).firestore(), critter);
    const valid = newCritter();
    const needs = valid.needs as Record<string, unknown>;

    await assertFails(setDoc(ref, { ...valid, species: "dragon" }));
    await assertFails(setDoc(ref, { ...valid, mood: "happy" }));
    await assertFails(setDoc(ref, { ...valid, position: { x: 1 } }));
    await assertFails(
      setDoc(ref, {
        ...valid,
        needs: { ...needs, levels: { ...(needs.levels as object), fun: 101 } },
      }),
    );
    await assertFails(setDoc(ref, { ...valid, needs: { ...needs, tending: "nap" } }));
    await assertFails(setDoc(ref, { ...valid, needs: { ...needs, minute: 580.5 } }));
    await assertSucceeds(setDoc(ref, { ...valid, needs: { ...needs, tending: "energy" } }));
  });

  it("never moves a critter to another home, and gives one stored before homes none", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [critter]: { ...newCritter(), home: "checkout-a", createdAt: yesterday },
      [cribChildPath(cribId, "critters", "old")]: {
        ...withoutHome(newCritter()),
        createdAt: yesterday,
      },
    });
    const db = signedInAs(environment(), playerUid).firestore();
    const old = doc(db, cribChildPath(cribId, "critters", "old"));

    await assertFails(updateDoc(doc(db, critter), { home: "checkout-b" }));
    await assertFails(updateDoc(doc(db, critter), { home: null }));
    await assertSucceeds(updateDoc(doc(db, critter), { name: "Fern" }));
    await assertFails(updateDoc(old, { home: "checkout-a" }));
    await assertFails(updateDoc(old, { name: "Moss" }));
    await assertSucceeds(updateDoc(old, { name: "Moss", home: null }));
  });

  it("keeps one plan per town, signed by whoever last built", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const main = doc(db, cribChildPath(cribId, "plans", mainPlanId));

    await assertSucceeds(setDoc(main, plan(playerUid)));
    await assertFails(setDoc(main, plan(strangerUid)));
    await assertFails(setDoc(doc(db, cribChildPath(cribId, "plans", "attic")), plan(playerUid)));
  });

  it("wants the land, blocks and paths of a plan, so none is ever stored half built", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const main = doc(db, cribChildPath(cribId, "plans", mainPlanId));

    for (const part of ["land", "blocks", "paths"]) {
      const rest = Object.entries(plan(playerUid)).filter(([key]) => key !== part);

      await assertFails(setDoc(main, Object.fromEntries(rest)));
      await assertFails(setDoc(main, { ...plan(playerUid), [part]: [] }));
    }
  });

  it("records who queued a task and keeps it through every change", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "tasks", "t1"));

    await assertFails(setDoc(ref, newTask(strangerUid)));
    await assertSucceeds(setDoc(ref, newTask(playerUid)));
    await assertSucceeds(updateDoc(ref, { state: "active", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { state: "done" }));
    await assertFails(updateDoc(ref, { createdBy: strangerUid, updatedAt: serverTimestamp() }));
  });

  it("keeps who placed furniture after someone else moves it", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "furniture", "f1"));
    const armchair = {
      kind: "armchair",
      at: { x: 1, z: 3 },
      rotation: 0,
      placedBy: playerUid,
      placedAt: serverTimestamp(),
    };

    await seed(environment(), { [ref.path]: { ...armchair, placedAt: yesterday } });
    await assertSucceeds(updateDoc(ref, { at: { x: 2, z: 3 }, rotation: Math.PI }));
    await assertFails(updateDoc(ref, { placedBy: strangerUid }));
    await assertFails(updateDoc(ref, { rotation: 7 }));
    await assertSucceeds(deleteDoc(ref));
  });

  it("stands furniture on any storey there can be, and on the ground with none said", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "furniture", "f1"));

    // As every piece was stored before there was an upstairs.
    await seed(environment(), {
      [ref.path]: { ...newPiece(playerUid), placedAt: yesterday },
    });
    await assertSucceeds(updateDoc(ref, { at: { x: 2, z: 3 } }));
    await assertSucceeds(updateDoc(ref, { storey: 5 }));
    await assertSucceeds(updateDoc(ref, { storey: 0 }));
    await assertFails(updateDoc(ref, { storey: 6 }));
    await assertFails(updateDoc(ref, { storey: 0.5 }));
    await assertFails(updateDoc(ref, { storey: "attic" }));
    await assertFails(updateDoc(ref, { floor: 1 }));
  });

  it("lets an agent wire up a hook as whoever runs it, one document to a hook", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "hooks", "f1_today"));
    const today = {
      furnitureId: "f1",
      hook: "today",
      value: "Stand-up at 10, dentist at 3",
      wiring: "Google Calendar: today's events on the primary calendar",
      everyMinutes: 60,
      critterId: "pip",
      setBy: playerUid,
      setAt: serverTimestamp(),
    };

    await assertSucceeds(setDoc(ref, today));
    await assertSucceeds(updateDoc(ref, { value: "Nothing on", setAt: serverTimestamp() }));
    await assertFails(
      updateDoc(ref, { value: "Lunch", setBy: strangerUid, setAt: serverTimestamp() }),
    );
    await assertFails(updateDoc(ref, { value: "Lunch" }));
    await assertFails(setDoc(doc(db, cribChildPath(cribId, "hooks", "f2_today")), today));
    await assertFails(setDoc(ref, { ...today, value: "x".repeat(121) }));
    await assertSucceeds(deleteDoc(ref));
  });

  it("lets two critters' agents chat a line at a time, one document to a pair", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "chats", "clover_pip"));
    const chat = {
      critters: ["pip", "clover"],
      lines: [],
      over: false,
      startedBy: playerUid,
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await assertSucceeds(setDoc(ref, chat));
    await assertSucceeds(
      updateDoc(ref, { lines: ["Morning, Clover!"], updatedAt: serverTimestamp() }),
    );
    await assertFails(updateDoc(ref, { lines: ["Morning, Clover!", "Hi!"] }));
    await assertFails(
      updateDoc(ref, {
        lines: Array.from({ length: 7 }, () => "Hi"),
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(ref, { lines: ["Morning!", "x".repeat(161)], updatedAt: serverTimestamp() }),
    );
    await assertFails(setDoc(doc(db, cribChildPath(cribId, "chats", "bramble_pip")), chat));
    await assertFails(
      setDoc(doc(db, cribChildPath(cribId, "chats", "clover_pip")), {
        ...chat,
        startedBy: strangerUid,
      }),
    );
    await assertSucceeds(deleteDoc(ref));
  });

  it("keeps what an agent left, as whoever runs it, with only web links players can open", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "keepsakes", "k1"));
    const roadmap = {
      taskId: "t1",
      critterId: "pip",
      title: "Q3 roadmap in Notion",
      place: "web",
      where: "https://www.notion.so/q3-roadmap",
      leftBy: playerUid,
      leftAt: serverTimestamp(),
    };
    const elsewhere = (changes: object) =>
      setDoc(doc(db, cribChildPath(cribId, "keepsakes", "k2")), { ...roadmap, ...changes });

    await assertSucceeds(setDoc(ref, roadmap));
    await assertFails(updateDoc(ref, { title: "Q4 roadmap" }));
    await assertSucceeds(elsewhere({ place: "file", where: "/home/sam/notes/roadmap.md" }));
    await assertFails(elsewhere({ where: "javascript:alert(1)" }));
    await assertFails(elsewhere({ place: "attic" }));
    await assertFails(elsewhere({ leftBy: strangerUid }));
    await assertSucceeds(deleteDoc(ref));
  });
  it("keeps the town's plugins, at secure addresses or on the player's own computer", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "plugins", "p1"));
    const linear = {
      name: "Linear",
      url: "https://mcp.linear.app/mcp",
      piece: "kanban-board",
      addedBy: playerUid,
      addedAt: serverTimestamp(),
    };
    let added = 1;
    // Each its own plugin, since writing one again would change it.
    const another = (changes: object) => {
      added += 1;

      return setDoc(doc(db, cribChildPath(cribId, "plugins", `p${added}`)), {
        ...linear,
        ...changes,
      });
    };

    await assertSucceeds(setDoc(ref, linear));
    await assertSucceeds(getDocs(collection(db, cribChildPath(cribId, "plugins"))));
    await assertFails(getDocs(collection(stranger, cribChildPath(cribId, "plugins"))));
    await assertFails(updateDoc(ref, { name: "Not Linear" }));
    await assertSucceeds(another({ url: "http://localhost:3000/mcp" }));
    await assertSucceeds(another({ url: "http://127.0.0.1/mcp" }));
    await assertSucceeds(another({ url: "http://[::1]:8000/mcp" }));
    await assertFails(another({ piece: "bed" }));
    await assertFails(another({ url: "http://mcp.example.com/mcp" }));
    await assertFails(another({ url: "http://localhost.example.com/mcp" }));
    await assertFails(another({ url: "https://me:secret@mcp.example.com/mcp" }));
    await assertFails(another({ url: "javascript:alert(1)" }));
    await assertFails(another({ addedBy: strangerUid }));
    await assertSucceeds(deleteDoc(ref));
  });
});
