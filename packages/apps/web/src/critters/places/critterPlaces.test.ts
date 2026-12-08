import { describe, expect, it } from "vitest";

import { meadowLot } from "../../building/lot/lot";
import { critterPlaces, wanderEvery } from "./critterPlaces";
import { needSeat } from "./needSpots";
import { stations } from "./stations";
import { deskSpot, standAt } from "./workYard";

const household = [
  { id: "pip", status: "working", activity: null, tending: null },
  { id: "clover", status: "blocked", activity: null, tending: null },
  { id: "bramble", status: "complete", activity: null, tending: null },
  { id: "acorn", status: "blocked", activity: null, tending: null },
] as const;

const statuses = ["working", "blocked", "complete"] as const;

function crowdOf(size: number, status?: (typeof statuses)[number]) {
  return Array.from({ length: size }, (_, index) => ({
    id: `c${index}`,
    status: status ?? statuses[index % 3],
    activity: null,
    tending: null,
  }));
}

function onLot(spot: { x: number; z: number }): boolean {
  return (
    spot.x >= meadowLot.minX &&
    spot.x <= meadowLot.maxX &&
    spot.z >= meadowLot.minZ &&
    spot.z <= meadowLot.maxZ
  );
}

describe("critterPlaces", () => {
  it("sends each critter where its status says: its desk, to you, or to rest", () => {
    expect(critterPlaces(household).map(({ id, place }) => `${id}:${place}`)).toEqual([
      "pip:desk",
      "clover:you",
      "bramble:rest",
      "acorn:you",
    ]);
  });

  it("gives every critter a spot of its own, however big the household", () => {
    for (const status of statuses) {
      const spots = critterPlaces(crowdOf(24, status)).map(({ spot }) => `${spot.x},${spot.z}`);

      expect(new Set(spots).size).toBe(spots.length);
    }
  });

  it("keeps desks off the lot, so nobody builds through them", () => {
    expect(critterPlaces(household)[0].spot).toEqual(deskSpot(0));
    expect(Array.from({ length: 24 }, (_, slot) => deskSpot(slot)).some(onLot)).toBe(false);
  });

  it("gathers critters waiting or resting in the garden, on the lot", () => {
    const outdoors = critterPlaces(crowdOf(24)).filter(({ place }) => place !== "desk");

    expect(outdoors.every(({ spot }) => onLot(spot))).toBe(true);
  });

  it("wanders resting critters between spots of their own as time goes by", () => {
    const resting = crowdOf(3, "complete");
    const at = (seconds: number) =>
      critterPlaces(resting, seconds * 1000).map(({ spot }) => `${spot.x},${spot.z}`);
    const rounds = Array.from({ length: 8 }, (_, round) => at(round * wanderEvery + 1));

    expect(new Set(rounds.map((spots) => spots[0])).size).toBeGreaterThan(1);
    expect(rounds.every((spots) => new Set(spots).size === spots.length)).toBe(true);
    expect(critterPlaces(resting)).toEqual(critterPlaces(resting, 0));
  });

  it("sends a critter on a break to where it sees to its need, unless it needs you", () => {
    const [snacking, napping, waiting] = critterPlaces([
      { id: "pip", status: "complete", activity: null, tending: "hunger" },
      { id: "clover", status: "working", activity: "reading", tending: "energy" },
      { id: "bramble", status: "blocked", activity: null, tending: "fun" },
    ]);

    expect(snacking).toMatchObject({
      place: "need",
      pose: "snack",
      spot: needSeat("hunger", 0).at,
    });
    expect(napping).toMatchObject({ place: "need", pose: "nap" });
    expect(waiting.place).toBe("you");
  });

  it("seats critters seeing to the same need side by side", () => {
    const snacking = critterPlaces(
      ["a", "b", "c", "d"].map((id) => ({
        id,
        status: "complete" as const,
        activity: null,
        tending: "hunger" as const,
      })),
    ).map(({ spot }) => `${spot.x},${spot.z}`);

    expect(new Set(snacking).size).toBe(4);
  });

  it("sends a working critter where its agent's step calls for, and keeps it at its desk to write or think", () => {
    const [reading, searching, running, fetching, writing, thinking] = critterPlaces(
      (["reading", "searching", "running", "fetching", "writing", "thinking"] as const).map(
        (activity) => ({ id: activity, status: "working" as const, activity, tending: null }),
      ),
    );

    expect(reading).toMatchObject({ place: "station", pose: "read" });
    expect(reading.spot).toEqual(standAt(stations.reading, 0));
    expect(searching).toMatchObject({ place: "station", pose: "rummage" });
    expect(running).toMatchObject({ place: "station", pose: "hammer" });
    expect(fetching).toMatchObject({ place: "station", pose: "post" });
    expect(writing).toMatchObject({ place: "desk", pose: "desk", spot: deskSpot(4) });
    expect(thinking).toMatchObject({ place: "desk", pose: "ponder", spot: deskSpot(5) });
  });

  it("lets a few critters share a station, and sends the rest to work at their desks", () => {
    const readers = critterPlaces(
      ["a", "b", "c", "d"].map((id) => ({
        id,
        status: "working" as const,
        activity: "reading" as const,
        tending: null,
      })),
    );

    expect(readers.map(({ spot }) => spot)).toEqual([
      standAt(stations.reading, 0),
      standAt(stations.reading, 1),
      standAt(stations.reading, 2),
      deskSpot(3),
    ]);
    expect(readers[3]).toMatchObject({ place: "desk", pose: "desk" });
  });

  it("is the same for everyone looking at the same crib", () => {
    expect(critterPlaces(household)).toEqual(critterPlaces([...household]));
  });
});
