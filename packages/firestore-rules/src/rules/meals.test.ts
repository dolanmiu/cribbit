import { assertFails, assertSucceeds, type RulesTestContext } from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  type DocumentData,
  getDocs,
  increment,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, cribPath } from "@punktown/models";

import {
  cribId,
  newCrib,
  newLease,
  newPiece,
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

type Firestore = ReturnType<RulesTestContext["firestore"]>;

const mealPath = cribChildPath(cribId, "meals", "pip");
const leasePath = cribChildPath(cribId, "leases", "pip");
const groceryPath = (kind: string) => cribChildPath(cribId, "larder", kind);

/** An omelette of eggs and cheese, as `uid`'s runner starts it. */
const omelette = (uid: string, more: DocumentData = {}): DocumentData => ({
  dish: "omelette",
  with: ["eggs", "cheese"],
  startedAt: 600,
  cookedBy: uid,
  cookedAt: serverTimestamp(),
  ...more,
});

/** One of a grocery taken out by Pip, as `uid`'s runner writes it. */
const taken = (uid: string, by: unknown = increment(-1)): DocumentData => ({
  count: by,
  change: { kind: "taken", id: "pip" },
  changedBy: uid,
  changedAt: serverTimestamp(),
});

/** A grocery delivered yesterday, `count` of it. */
const stocked = (count: number): DocumentData => ({
  count,
  change: { kind: "delivered", id: playerUid },
  changedBy: playerUid,
  changedAt: yesterday,
});

/** Starts a meal and takes `groceries` out of the larder for it, in one write. */
const cook = (
  db: Firestore,
  uid: string,
  meal: DocumentData | null,
  groceries: readonly string[],
  take: DocumentData = taken(uid),
) => {
  const batch = writeBatch(db);

  if (meal !== null) {
    batch.set(doc(db, mealPath), meal);
  }

  for (const grocery of groceries) {
    batch.update(doc(db, groceryPath(grocery)), take);
  }

  return batch.commit();
};

/** The crib with eggs, cheese and milk in, and Pip's lease held by `uid`'s live runner. */
const seedKitchen = async (
  environment: Parameters<typeof seedCrib>[0],
  uid: string,
  hosting: "local" | "hosted" = "local",
) => {
  await seedCrib(environment);
  await seed(environment, {
    [cribPath(cribId)]: {
      ...newCrib(ownerUid),
      hosting,
      createdAt: yesterday,
      clock: { minute: 580, speed: "play", setAt: yesterday, keptAt: yesterday },
    },
    [cribChildPath(cribId, "runners", "runner-1")]: {
      ...runningRunner(uid),
      kind: uid === serverUid ? "server" : "browser",
    },
    [leasePath]: { ...newLease("runner-1", uid), since: yesterday },
    [groceryPath("eggs")]: stocked(2),
    [groceryPath("cheese")]: stocked(1),
    [groceryPath("milk")]: stocked(3),
  });
};

describe("critters' meals", () => {
  const environment = useRulesTestEnvironment();

  it("lets the critter's runner cook, taking one of each grocery the meal names", async () => {
    await seedKitchen(environment(), playerUid);
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(cook(db, playerUid, omelette(playerUid), ["eggs", "milk"]));
    await assertFails(
      cook(db, playerUid, omelette(playerUid), ["eggs", "cheese"], taken(playerUid, increment(-2))),
    );
    await assertFails(cook(db, playerUid, omelette(playerUid, { cookedBy: ownerUid }), ["eggs"]));
    await assertSucceeds(cook(db, playerUid, omelette(playerUid), ["eggs", "cheese"]));
  });

  it("takes nothing out of the larder without a meal started in the same write", async () => {
    await seedKitchen(environment(), playerUid);
    await seed(environment(), { [mealPath]: { ...omelette(playerUid), cookedAt: yesterday } });
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(cook(db, playerUid, null, ["eggs"]));
  });

  it("cooks only for the runner holding the critter's lease", async () => {
    await seedKitchen(environment(), playerUid);
    const db = signedInAs(environment(), ownerUid).firestore();

    await assertFails(setDoc(doc(db, mealPath), omelette(ownerUid)));
    await assertFails(cook(db, ownerUid, omelette(ownerUid), ["eggs", "cheese"]));
  });

  it("lets PunkTown's server cook for a critter it holds, and see what's in the kitchen", async () => {
    await seedKitchen(environment(), serverUid, "hosted");
    await seed(environment(), {
      [cribChildPath(cribId, "furniture", "stove-1")]: {
        ...newPiece(playerUid, "stove"),
        placedAt: yesterday,
      },
    });
    const server = signedInAsServer(environment()).firestore();

    await assertSucceeds(getDocs(collection(server, cribChildPath(cribId, "furniture"))));
    await assertSucceeds(getDocs(collection(server, cribChildPath(cribId, "larder"))));
    await assertSucceeds(cook(server, serverUid, omelette(serverUid), ["eggs", "cheese"]));
    await assertSucceeds(getDocs(collection(server, cribChildPath(cribId, "meals"))));
  });
});
