import { describe, expect, it } from "vitest";

import { pip } from "../../account/fakeAccounts.test-utils";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import { whereCrittersRun } from "./whereCrittersRun";

describe("whereCrittersRun", () => {
  it("says whose computer runs each critter, and which are waiting", () => {
    const now = Date.now();
    const crib = sampleCrib();
    const runners = [
      sampleRunner({ id: "mine" }),
      sampleRunner({ id: "sam-tab", uid: "u2", displayName: "Sam" }),
      sampleRunner({ id: "server", uid: "punktown", kind: "server" }),
      sampleRunner({ id: "quiet", heartbeatAtMs: 0 }),
    ];
    const held = ["mine", "sam-tab", "quiet"];
    const critters = crib.critters.map((critter, index) => ({ ...critter, runner: held[index] }));

    expect(whereCrittersRun({ ...crib, runners, critters }, pip.uid, now)).toEqual([
      { id: "pip", name: "Pip", place: "On your computer" },
      { id: "clover", name: "Clover", place: "On Sam's computer" },
      { id: "bramble", name: "Bramble", place: "Waiting for a computer" },
    ]);
    expect(
      whereCrittersRun(
        { ...crib, runners, critters: [{ ...crib.critters[0], runner: "server" }] },
        pip.uid,
        now,
      ),
    ).toEqual([{ id: "pip", name: "Pip", place: "On PunkTown's servers" }]);
  });

  it("says whose terminal or desktop app runs a critter that lives in a checkout, or that it waits for one", () => {
    const now = Date.now();
    const crib = sampleCrib();
    const [pipCritter, cloverCritter] = crib.critters;
    const runners = [
      sampleRunner({ id: "my-terminal", kind: "cli", home: "a" }),
      sampleRunner({ id: "sam-terminal", uid: "u2", displayName: "Sam", kind: "cli", home: "b" }),
      sampleRunner({
        id: "sam-desktop",
        uid: "u2",
        displayName: "Sam",
        kind: "desktop",
        home: "d",
      }),
    ];
    const critters = [
      { ...pipCritter, home: "a", runner: "my-terminal" },
      { ...cloverCritter, home: "b", runner: "sam-terminal" },
      { ...pipCritter, id: "fern", name: "Fern", home: "c", runner: null },
      { ...cloverCritter, id: "moss", name: "Moss", home: "d", runner: "sam-desktop" },
    ];

    expect(whereCrittersRun({ ...crib, runners, critters }, pip.uid, now)).toEqual([
      { id: "pip", name: "Pip", place: "In your terminal" },
      { id: "clover", name: "Clover", place: "In Sam's terminal" },
      { id: "fern", name: "Fern", place: "Waiting for its terminal or desktop app" },
      { id: "moss", name: "Moss", place: "In Sam's desktop app" },
    ]);
  });

  it("says a hosted crib's critters wait for PunkTown's servers, which run them", () => {
    const crib = sampleCrib();
    const [pipCritter, cloverCritter] = crib.critters;
    const runners = [sampleRunner({ id: "server-1", uid: "punktown-server", kind: "server" })];
    const critters = [
      { ...pipCritter, runner: "server-1" },
      { ...cloverCritter, runner: null },
    ];

    expect(
      whereCrittersRun({ ...crib, hosting: "hosted", runners, critters }, pip.uid, Date.now()),
    ).toEqual([
      { id: "pip", name: "Pip", place: "On PunkTown's servers" },
      { id: "clover", name: "Clover", place: "Waiting for PunkTown's servers" },
    ]);
  });
});
