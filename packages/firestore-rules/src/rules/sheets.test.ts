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

import { cribChildPath } from "@punktown/models";

import { cribId, seed, seedCrib } from "../fixtures";
import {
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const sheet = (writtenBy: string, changes: Record<string, unknown> = {}) => ({
  furnitureId: "cabinet",
  title: "How we release",
  text: "Tag it, then let CI publish it.",
  keptIn: null,
  critterId: "pip",
  writtenBy,
  writtenAt: serverTimestamp(),
  ...changes,
});

/** The crib with a filing cabinet standing in it. */
const seedCabinet = async (environment: Parameters<typeof seed>[0]): Promise<void> => {
  await seedCrib(environment);
  await seed(environment, {
    [cribChildPath(cribId, "furniture", "cabinet")]: {
      kind: "filing-cabinet",
      at: { x: 0, z: 0 },
      rotation: 0,
      placedBy: playerUid,
      placedAt: Timestamp.now(),
    },
  });
};

describe("sheets", () => {
  const environment = useRulesTestEnvironment();

  it("files a titled sheet in a piece standing in the town, as whoever wrote it", async () => {
    await seedCabinet(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "sheets", "release"));

    await assertFails(setDoc(ref, sheet(strangerUid)));
    await assertFails(setDoc(ref, sheet(playerUid, { title: "" })));
    await assertFails(setDoc(ref, sheet(playerUid, { text: "x".repeat(20_001) })));
    await assertFails(setDoc(ref, sheet(playerUid, { furnitureId: "nowhere" })));
    await assertFails(
      setDoc(
        ref,
        sheet(playerUid, {
          keptIn: {
            where: "data:text/html,hi",
            wiring: "Notion",
            everyMinutes: 0,
            critterId: "pip",
          },
        }),
      ),
    );
    await assertSucceeds(setDoc(ref, sheet(playerUid)));
    await assertSucceeds(
      updateDoc(ref, {
        text: "Tag it.",
        keptIn: {
          where: "https://www.notion.so/Releasing",
          wiring: "Notion: the Releasing page",
          everyMinutes: 60,
          critterId: "pip",
        },
        writtenBy: playerUid,
        writtenAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(ref, {
        furnitureId: "elsewhere",
        writtenBy: playerUid,
        writtenAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(getDocs(collection(db, cribChildPath(cribId, "sheets"))));
  });

  it("lets only the household take a sheet away", async () => {
    await seedCabinet(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, cribChildPath(cribId, "sheets", "release"));

    await assertSucceeds(setDoc(ref, sheet(playerUid)));
    await assertFails(deleteDoc(doc(signedInAs(environment(), strangerUid).firestore(), ref.path)));
    await assertSucceeds(deleteDoc(ref));
  });
});
