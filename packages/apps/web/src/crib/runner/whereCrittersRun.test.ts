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
      sampleRunner({ id: "server", uid: "cribbit", kind: "server" }),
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
    ).toEqual([{ id: "pip", name: "Pip", place: "On Cribbit's servers" }]);
  });
});
