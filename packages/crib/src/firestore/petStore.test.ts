import { afterEach, describe, expect, it, vi } from "vitest";

import { acornSettings, petPrices, petSupplyKinds } from "@punktown/models";

import type { StoredPlanting } from "../pets/plantings";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createFurnishingsStore } from "./furnitureStore";
import { createPetStore } from "./petStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const suppliesPath = "cribs/crib-1/petSupplies/main";
const plantingPath = "cribs/crib-1/plantings/tank-1";
const pursePath = "cribs/crib-1/purses/main";

/** Every supply's count, none of each but `counts`. */
const every = (counts: Record<string, number>) =>
  Object.fromEntries(petSupplyKinds.map((kind) => [kind, counts[kind] ?? 0]));

describe("createPetStore", () => {
  it("brings a basket home, paid for from the purse in the same write", async () => {
    await createPetStore(db).buy(
      "crib-1",
      "uid-1",
      { eelgrass: 2, "water-lily": 1 },
      { acorns: acornSettings.starting, stored: false },
    );

    expect(firestore.docs.get(suppliesPath)).toMatchObject({
      stock: every({ eelgrass: 2, "water-lily": 1 }),
      change: { kind: "bought", id: "uid-1" },
      changedBy: "uid-1",
    });
    expect(firestore.docs.get(pursePath)).toMatchObject({
      acorns: acornSettings.starting - 2 * 4 - 8,
      change: { kind: "pet-supplies", id: "main" },
    });
  });

  it("moves a plant from the supplies into a tank, and back out", async () => {
    const store = createPetStore(db);

    firestore.docs.set(suppliesPath, { stock: every({ hornwort: 2 }) });
    await store.plant("crib-1", "uid-2", "tank-1", "hornwort");
    await store.plant("crib-1", "uid-2", "tank-1", "hornwort");
    await store.takeOut("crib-1", "uid-2", "tank-1", "hornwort");

    expect(firestore.docs.get(suppliesPath)).toMatchObject({
      stock: every({ hornwort: 1 }),
      change: { kind: "unplanted", id: "tank-1" },
    });
    expect(firestore.docs.get(plantingPath)).toMatchObject({
      plants: { hornwort: 1, eelgrass: 0 },
      changedBy: "uid-2",
    });
  });

  it("follows what's planted where", async () => {
    const store = createPetStore(db);
    const seen: (readonly StoredPlanting[])[] = [];

    firestore.docs.set(suppliesPath, { stock: every({ eelgrass: 1 }) });
    const stop = store.watchPlantings(
      "crib-1",
      (plantings) => seen.push(plantings),
      () => {},
    );

    await store.plant("crib-1", "uid-1", "tank-1", "eelgrass");
    stop();

    expect(seen.at(-1)).toEqual([{ furnitureId: "tank-1", plants: { eelgrass: 1 } }]);
    expect(firestore.docs.get(suppliesPath)).toMatchObject({ stock: every({}) });
  });

  it("brings a pet home fed, paid for from the purse in the same write, and renames it", async () => {
    const store = createPetStore(db);

    await store.adopt(
      "crib-1",
      "uid-1",
      { id: "pet-1", name: "Mochi", species: "cat", coat: "ginger" },
      600,
      { acorns: acornSettings.starting, stored: false },
    );
    await store.rename("crib-1", "uid-2", "pet-1", "Tofu");

    expect(firestore.docs.get("cribs/crib-1/pets/pet-1")).toMatchObject({
      name: "Tofu",
      species: "cat",
      coat: "ginger",
      adoptedAt: 600,
      fedAt: 600,
      ate: null,
      adoptedBy: "uid-1",
      changedBy: "uid-2",
    });
    expect(firestore.docs.get(pursePath)).toMatchObject({
      acorns: acornSettings.starting - petPrices.cat,
      change: { kind: "adopted", id: "pet-1" },
    });
  });

  it("gives an aquarium's plants back as it's put away", async () => {
    firestore.docs.set("cribs/crib-1/furniture/tank-1", { kind: "fish-tank" });
    firestore.docs.set(suppliesPath, { stock: every({}) });
    firestore.docs.set(plantingPath, { plants: every({ "moss-ball": 2, eelgrass: 1 }) });

    await createFurnishingsStore(db).removePiece("crib-1", "tank-1", "uid-1");

    expect(firestore.docs.has(plantingPath)).toBe(false);
    expect(firestore.docs.get(suppliesPath)).toMatchObject({
      stock: every({ "moss-ball": 2, eelgrass: 1 }),
      change: { kind: "unplanted", id: "tank-1" },
    });
  });
});
