import { describe, expect, it } from "vitest";

import { bareHome, emptyPlan, isAfloat, yardOf } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { critterPlaces, type PlaceableCritter } from "./critterPlaces";
import {
  crowdOf,
  deskSpot,
  errandAt,
  letterbox,
  needSpot,
  placesOf,
  statuses,
  working,
} from "./critterPlaces.test-utils";
import { wanderEvery } from "./restingSpots";

const household = [
  { id: "pip", status: "working", activity: null, tending: null },
  { id: "clover", status: "blocked", activity: null, tending: null },
  { id: "bramble", status: "complete", activity: null, tending: null },
  { id: "acorn", status: "blocked", activity: null, tending: null },
] as const;

describe("critterPlaces", () => {
  it("sends each critter where its status says: its desk, to you, or to rest", () => {
    expect(placesOf(household).map(({ id, place }) => `${id}:${place}`)).toEqual([
      "pip:desk",
      "clover:you",
      "bramble:rest",
      "acorn:you",
    ]);
  });

  it("brings finished work to you once it's done, behind anyone who needs you", () => {
    const bringing = [
      { id: "pip", status: "complete", activity: null, tending: null, toLookOver: true },
      { id: "fern", status: "working", activity: null, tending: null, toLookOver: true },
      { id: "clover", status: "blocked", activity: null, tending: null },
      { id: "moss", status: "complete", activity: null, tending: "hunger", toLookOver: true },
    ] as const;
    const placed = placesOf(bringing);
    const front = placesOf([household[1]])[0];

    expect(placed.map(({ id, place }) => `${id}:${place}`)).toEqual([
      "pip:bringing",
      "fern:desk",
      "clover:you",
      "moss:need",
    ]);
    // The one who needs you takes the front of the line, whoever comes first in the crib.
    expect(placed[2].spot).toEqual(front.spot);
    expect(placed[0].spot).not.toEqual(front.spot);
    expect(placed[0].pose).toBe("you");
  });

  it("gives every critter a spot of its own, however big the household", () => {
    for (const status of statuses) {
      const spots = placesOf(crowdOf(24, status)).map(({ spot }) => `${spot.x},${spot.z}`);

      expect(new Set(spots).size).toBe(spots.length);
    }
  });

  it("treads water with no land to stand on, everyone in a place of their own", () => {
    const afloat = critterPlaces(household, yardOf(bareHome, [], household.length));
    const spots = afloat.map(({ spot }) => `${spot.x},${spot.z}`);

    expect(afloat.map(({ place }) => place)).toEqual(["desk", "you", "rest", "you"]);
    expect(new Set(spots).size).toBe(spots.length);
  });

  it("keeps critters waiting or resting ashore, wherever the land is", () => {
    const home = { town: townWith({}, [], nearPlots.slice(0, 60)), drawn: emptyPlan };
    const outdoors = critterPlaces(crowdOf(24), yardOf(home, [], 24)).filter(
      ({ place }) => place !== "desk",
    );

    expect(outdoors.length).toBeGreaterThan(10);
    expect(outdoors.every(({ spot }) => !isAfloat(home.town, spot))).toBe(true);
  });

  it("wanders resting critters between spots of their own as time goes by", () => {
    const resting = crowdOf(3, "complete");
    const at = (seconds: number) =>
      placesOf(resting, seconds * 1000).map(({ spot }) => `${spot.x},${spot.z}`);
    const rounds = Array.from({ length: 8 }, (_, round) => at(round * wanderEvery + 1));

    expect(new Set(rounds.map((spots) => spots[0])).size).toBeGreaterThan(1);
    expect(rounds.every((spots) => new Set(spots).size === spots.length)).toBe(true);
    expect(placesOf(resting)).toEqual(placesOf(resting, 0));
  });

  it("sends a critter on a break to where it sees to its need, unless it needs you", () => {
    const [snacking, napping, waiting] = placesOf([
      { id: "pip", status: "complete", activity: null, tending: "hunger" },
      { id: "clover", status: "working", activity: "reading", tending: "energy" },
      { id: "bramble", status: "blocked", activity: null, tending: "fun" },
    ]);

    expect(snacking).toMatchObject({
      place: "need",
      pose: "snack",
      spot: needSpot("hunger", 0),
    });
    expect(napping).toMatchObject({ place: "need", pose: "nap" });
    expect(waiting.place).toBe("you");
  });

  it("seats critters seeing to the same need side by side", () => {
    const snacking = placesOf(
      ["a", "b", "c", "d"].map((id) => ({
        id,
        status: "complete" as const,
        activity: null,
        tending: "hunger" as const,
      })),
    ).map(({ spot }) => `${spot.x},${spot.z}`);

    expect(new Set(snacking).size).toBe(4);
  });

  it("meets a critter at the bench for a chat its agent was drawn into, unless it's busy", () => {
    const [starter, drawnIn, working] = placesOf([
      { id: "pip", status: "complete", activity: null, tending: "social", chatting: true },
      { id: "clover", status: "complete", activity: null, tending: null, chatting: true },
      { id: "bramble", status: "working", activity: null, tending: null, chatting: true },
    ]);

    expect(starter).toMatchObject({ place: "need", pose: "chat", spot: needSpot("social", 0) });
    expect(drawnIn).toMatchObject({ place: "need", pose: "chat", spot: needSpot("social", 1) });
    expect(working.place).toBe("desk");
  });

  it("keeps a critter at its desk whatever its agent does there, pondering while it thinks", () => {
    const [reading, running, thinking] = placesOf(
      (["reading", "running", "thinking"] as const).map((activity) => working(activity, activity)),
    );

    expect(reading).toMatchObject({ place: "desk", pose: "desk", spot: deskSpot(0) });
    expect(running).toMatchObject({ place: "desk", pose: "desk", spot: deskSpot(1) });
    expect(thinking).toMatchObject({ place: "desk", pose: "ponder", spot: deskSpot(2) });
  });

  it("sends a critter to use its agent's tool where its runner says, to be there in time", () => {
    const { stand, standFacing } = letterbox;
    const errand = errandAt(stand, { yard: "letterbox", facing: standFacing, seconds: 4 });
    const [posting, back, asking] = placesOf([
      { ...working("a", "thinking"), errand },
      { ...working("b", null), errand: { ...errand, over: true, problem: "Sign in again." } },
      { ...working("c", null), errand, status: "blocked" },
    ]);

    expect(posting).toMatchObject({
      place: "station",
      pose: "post",
      spot: stand,
      facing: standFacing,
      arriveIn: 4,
      furnitureId: null,
    });
    expect(back).toMatchObject({ place: "desk", spot: deskSpot(1) });
    expect(asking.place).toBe("you");
  });

  it("brings a critter to its desk to answer one who has come to ask it something", () => {
    const beside = { x: deskSpot(1).x + 0.55, z: deskSpot(1).z };
    const asking = { ...working("a", null), errand: errandAt(beside, { facing: -Math.PI / 2 }) };
    const visited = (critter: Partial<PlaceableCritter>) =>
      placesOf([asking, { ...working("b", null), visitor: "a", ...critter }]);
    const [visitor, asked] = visited({});

    expect(visitor).toMatchObject({ pose: "chat", spot: beside, arriveIn: 3 });
    expect(asked).toMatchObject({ place: "desk", pose: "chat", spot: deskSpot(1) });
    expect(asked.facing).toBeCloseTo(Math.PI / 2);

    // It comes back from a break or a rest for it, but not from asking you something.
    expect(visited({ tending: "hunger", status: "complete" })[1].spot).toEqual(deskSpot(1));
    expect(visited({ status: "complete" })[1].spot).toEqual(deskSpot(1));
    expect(visited({ status: "blocked" })[1].place).toBe("you");
  });

  it("puts down the tool in hand before it turns to a visitor", () => {
    const { stand } = letterbox;
    const [, busy] = placesOf([
      { ...working("a", null), errand: errandAt(deskSpot(1)) },
      { ...working("b", null), visitor: "a", errand: errandAt(stand, { yard: "letterbox" }) },
    ]);

    expect(busy).toMatchObject({ place: "station", pose: "post", spot: stand });
  });

  it("is the same for everyone looking at the same town", () => {
    expect(placesOf(household)).toEqual(placesOf([...household]));
  });
});
