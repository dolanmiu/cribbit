import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  type DocumentData,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { acornSettings, cribChildPath, furniturePrices, mainPurseId } from "@punktown/models";

import { cribId, newPiece, pursed, seed, seedCrib, yesterday } from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const piecePath = cribChildPath(cribId, "furniture", "tank-1");
const tankPath = cribChildPath(cribId, "tanks", "tank-1");

/** A tank's upkeep as `uid` keeps it just now. */
const keptBy = (uid: string, more: DocumentData = {}): DocumentData => ({
  tendedAt: 600,
  cleanedAt: 600,
  keptBy: uid,
  keptAt: serverTimestamp(),
  ...more,
});

describe("keeping tanks", () => {
  const environment = useRulesTestEnvironment();

  it("lets any member tend a standing tank, as themselves, just now", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [piecePath]: { ...newPiece(ownerUid, "aquarium"), placedAt: yesterday },
      [tankPath]: { ...keptBy(ownerUid), keptAt: yesterday },
    });
    const player = signedInAs(environment(), playerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();

    await assertSucceeds(getDoc(doc(player, tankPath)));
    await assertFails(getDoc(doc(stranger, tankPath)));
    await assertFails(updateDoc(doc(player, tankPath), { tendedAt: 700 }));
    await assertFails(
      updateDoc(doc(player, tankPath), {
        tendedAt: 700,
        keptBy: ownerUid,
        keptAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(player, tankPath), { tendedAt: 700, keptBy: playerUid, keptAt: yesterday }),
    );
    await assertFails(
      updateDoc(doc(player, tankPath), {
        tendedAt: -1,
        keptBy: playerUid,
        keptAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      updateDoc(doc(player, tankPath), {
        tendedAt: 700,
        keptBy: playerUid,
        keptAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(stranger, tankPath), {
        cleanedAt: 700,
        keptBy: strangerUid,
        keptAt: serverTimestamp(),
      }),
    );
  });

  it("keeps a tank only for a piece that stands, or is put down with it", async () => {
    await seedCrib(environment());
    const owner = signedInAs(environment(), ownerUid).firestore();

    await assertFails(setDoc(doc(owner, tankPath), keptBy(ownerUid)));

    const batch = writeBatch(owner);

    batch.set(doc(owner, piecePath), newPiece(ownerUid, "terrarium"));
    batch.set(
      doc(owner, cribChildPath(cribId, "purses", mainPurseId)),
      pursed(ownerUid, acornSettings.starting - furniturePrices.terrarium, "bought", "tank-1"),
      { merge: true },
    );
    batch.set(doc(owner, tankPath), keptBy(ownerUid));
    await assertSucceeds(batch.commit());
    await assertSucceeds(deleteDoc(doc(owner, tankPath)));
  });
});
