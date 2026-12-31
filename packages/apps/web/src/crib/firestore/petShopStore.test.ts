import { afterEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";
import { acornSettings, petSupplyPrices } from "@punktown/models";

import { pip } from "../../account/fakeAccounts.test-utils";
import { p } from "../../building/planFixtures.test-utils";
import { createFirestoreCribStore } from "./firestoreCribStore";
import { watchCrib } from "./watchCrib.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("@punktown/crib/testing/fakeFirestore")).firestore.module,
);

afterEach(resetFirestore);

describe("the crib store's pet shop", () => {
  it("hears plants bought, planted in an aquarium, and returned when it's put away", async () => {
    const { store, latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip, null));

    expect(latest()?.petStock).toEqual({});
    expect(latest()?.plantings).toEqual([]);

    await store.buyPetSupplies(pip.uid, pip.uid, { "java-fern": 2 }, latest()!.purse);

    expect(latest()?.petStock).toEqual({ "java-fern": 2 });
    expect(latest()?.purse.acorns).toBe(acornSettings.starting - 2 * petSupplyPrices["java-fern"]);

    await store.placeFurniture(
      pip.uid,
      pip.uid,
      { id: "t1", kind: "fish-tank", at: p(1, 5), rotation: 0 },
      latest()!.purse,
      600,
    );
    await store.plant(pip.uid, pip.uid, "t1", "java-fern");

    expect(latest()?.petStock).toEqual({ "java-fern": 1 });
    expect(latest()?.plantings).toEqual([{ furnitureId: "t1", plants: { "java-fern": 1 } }]);

    await store.removeFurniture(pip.uid, "t1", pip.uid);

    expect(latest()?.petStock).toEqual({ "java-fern": 2 });
    expect(latest()?.plantings).toEqual([]);
    expect(firestore.docs.get(`cribs/${pip.uid}/plantings/t1`)).toBeUndefined();
  });
});
