import { afterEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";
import { nearPlots } from "@punktown/crib/testing/sampleTown";

import { pip } from "../../account/fakeAccounts.test-utils";
import { reversed } from "../../building/homeChange";
import { createFirestoreCribStore } from "./firestoreCribStore";
import { watchCrib } from "./watchCrib.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("@punktown/crib/testing/fakeFirestore")).firestore.module,
);

afterEach(resetFirestore);

describe("building on the stored plan", () => {
  it("makes each stroke of building on the plan as it is stored", async () => {
    const { store, latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip, null));
    const [first, second] = nearPlots;
    const build = (plot: number) =>
      store.editPlan(pip.uid, pip.uid, {
        type: "build",
        blocks: [{ plot, storey: 0 }],
        shape: "house",
        paint: "mint",
      });

    await store.editPlan(pip.uid, pip.uid, { type: "raise", plots: [first, second] });
    await build(first);
    await build(second);

    expect(latest()?.home.town).toEqual({
      land: { [first]: true, [second]: true },
      blocks: { [`${first}:0`]: "house mint", [`${second}:0`]: "house mint" },
      paths: {},
    });
    expect(firestore.docs.get(`cribs/${pip.uid}/plans/main`)).toMatchObject({ updatedBy: pip.uid });
  });

  it("says what each stroke changed, and takes it back only where nobody has built since", async () => {
    const { store, latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip, null));
    const [first, second] = nearPlots;
    const land = () => Object.keys(latest()?.home.town.land ?? {}).map(Number);
    const raised = await store.editPlan(pip.uid, pip.uid, {
      type: "raise",
      plots: [first, second],
    });

    expect(raised.land).toEqual({
      [first]: { before: undefined, after: true },
      [second]: { before: undefined, after: true },
    });

    // Somebody else gives one of them back to the sea meanwhile.
    await store.editPlan(pip.uid, "clover", {
      type: "clear",
      land: [first],
      blocks: [],
      paths: [],
      walls: [],
    });

    expect(await store.restorePlan(pip.uid, pip.uid, reversed(raised))).toBe(true);
    expect(land()).toEqual([]);

    // It's all gone now, so taking it back again would undo nothing of the player's own.
    expect(await store.restorePlan(pip.uid, pip.uid, reversed(raised))).toBe(false);
    expect(await store.restorePlan(pip.uid, pip.uid, raised)).toBe(true);
    expect(land().sort()).toEqual([first, second].sort());
  });

  it("starts from the open sea if the stored plan is missing", async () => {
    const store = createFirestoreCribStore(db);

    await store.editPlan("bare", pip.uid, { type: "raise", plots: [nearPlots[0]] });

    expect(firestore.docs.get("cribs/bare/plans/main")?.land).toEqual({ [nearPlots[0]]: true });
  });

  it("keeps ground under a crib from before land could be built, all of it, when it's built on", async () => {
    const { store, latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip, null));
    const path = `cribs/${pip.uid}/plans/main`;
    const older = Object.entries(firestore.docs.get(path) ?? {}).filter(([key]) => key !== "land");

    firestore.docs.set(path, Object.fromEntries(older));
    await store.editPlan(pip.uid, pip.uid, {
      type: "build",
      blocks: [{ plot: nearPlots[0], storey: 0 }],
      shape: "tower",
      paint: "berry",
    });

    expect(Object.keys(latest()?.home.town.land ?? {})).toHaveLength(nearPlots.length);
    expect(latest()?.home.town.blocks).toEqual({ [`${nearPlots[0]}:0`]: "tower berry" });
  });
});
