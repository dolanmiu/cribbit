import { describe, expect, it } from "vitest";

import { meadowLot } from "../../building/lot/lot";
import { critterPlaces, wanderEvery } from "./critterPlaces";
import { needSeat } from "./needSpots";
import { deskSpot } from "./workYard";

const household = [
  { id: "pip", status: "working", tending: null },
  { id: "clover", status: "blocked", tending: null },
  { id: "bramble", status: "complete", tending: null },
  { id: "acorn", status: "blocked", tending: null },
] as const;

const statuses = ["working", "blocked", "complete"] as const;

function crowdOf(size: number, status?: (typeof statuses)[number]) {
  return Array.from({ length: size }, (_, index) => ({
    id: `c${index}`,
    status: status ?? statuses[index % 3],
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
      { id: "pip", status: "complete", tending: "hunger" },
      { id: "clover", status: "working", tending: "energy" },
      { id: "bramble", status: "blocked", tending: "fun" },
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
        tending: "hunger" as const,
      })),
    ).map(({ spot }) => `${spot.x},${spot.z}`);

    expect(new Set(snacking).size).toBe(4);
  });

  it("is the same for everyone looking at the same crib", () => {
    expect(critterPlaces(household)).toEqual(critterPlaces([...household]));
  });
});
