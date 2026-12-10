import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath } from "@cribbit/models";

import { cribId, seed, seedCrib } from "../fixtures";
import {
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const board = (setBy: string, columns: unknown[] = ["To do", "Doing", "Done"]) => ({
  columns,
  lanes: ["Web", "CLI"],
  setBy,
  setAt: serverTimestamp(),
});

const card = (writtenBy: string, furnitureId = "kanban") => ({
  furnitureId,
  title: "Wire up the calendar",
  note: "",
  column: "To do",
  lane: "Web",
  critterId: null,
  order: 1,
  writtenBy,
  writtenAt: serverTimestamp(),
});

/** The crib with a kanban board standing in it. */
const seedBoard = async (environment: Parameters<typeof seed>[0]): Promise<void> => {
  await seedCrib(environment);
  await seed(environment, {
    [cribChildPath(cribId, "furniture", "kanban")]: {
      kind: "kanban-board",
      at: { x: 0, z: 0 },
      rotation: 0,
      placedBy: playerUid,
      placedAt: Timestamp.now(),
    },
  });
};

describe("kanban boards", () => {
  const environment = useRulesTestEnvironment();

  it("lays out a board standing in the crib, in a few short names", async () => {
    await seedBoard(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "boards", "kanban"));

    await assertFails(setDoc(ref, board(strangerUid)));
    await assertFails(setDoc(ref, board(playerUid, [])));
    await assertFails(setDoc(ref, board(playerUid, ["To do", ""])));
    await assertFails(setDoc(ref, board(playerUid, ["To do", 3])));
    await assertFails(setDoc(ref, board(playerUid, ["x".repeat(41)])));
    await assertFails(setDoc(ref, board(playerUid, ["1", "2", "3", "4", "5", "6", "7"])));
    await assertFails(
      setDoc(doc(db, cribChildPath(cribId, "boards", "nowhere")), board(playerUid)),
    );
    await assertSucceeds(setDoc(ref, board(playerUid)));
    await assertSucceeds(setDoc(ref, board(playerUid, ["Backlog", "Now"])));
    await assertSucceeds(getDocs(collection(db, cribChildPath(cribId, "boards"))));
    await assertFails(
      getDocs(
        collection(
          signedInAs(environment(), strangerUid).firestore(),
          cribChildPath(cribId, "boards"),
        ),
      ),
    );
  });

  it("keeps cards on a board standing in the crib, stamped with who wrote them", async () => {
    await seedBoard(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "cards", "c1"));

    await assertFails(setDoc(ref, card(strangerUid)));
    await assertFails(setDoc(ref, { ...card(playerUid), title: "" }));
    await assertFails(setDoc(ref, { ...card(playerUid), note: "x".repeat(1001) }));
    await assertFails(setDoc(ref, card(playerUid, "nowhere")));
    await assertSucceeds(setDoc(ref, card(playerUid)));
    await assertSucceeds(
      updateDoc(ref, {
        column: "Doing",
        critterId: "pip",
        writtenBy: playerUid,
        writtenAt: serverTimestamp(),
      }),
    );
    await assertFails(updateDoc(ref, { column: "Done" }));
    await assertFails(
      updateDoc(ref, {
        furnitureId: "elsewhere",
        writtenBy: playerUid,
        writtenAt: serverTimestamp(),
      }),
    );
    await assertFails(
      deleteDoc(
        doc(
          signedInAs(environment(), strangerUid).firestore(),
          cribChildPath(cribId, "cards", "c1"),
        ),
      ),
    );
    await assertSucceeds(deleteDoc(ref));
  });
});
