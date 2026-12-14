import { describe, expect, it } from "vitest";

import { fixtureUnder } from "../../building/lot/fixtures";
import { meadowLot } from "../../building/lot/meadowLot";
import { emptyPlan } from "../../building/plan/buildPlan";
import { p } from "../../building/planFixtures.test-utils";
import type { PlacedFurniture } from "../../furniture/footprint";
import { critterPlaces, type PlaceableCritter, wanderEvery } from "./critterPlaces";
import { furnishedHome, isTaken } from "./furnishedHome";
import { cookingAt } from "./kitchenPlaces";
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

const crowdOf = (size: number, status?: (typeof statuses)[number]) => {
  return Array.from({ length: size }, (_, index) => ({
    id: `c${index}`,
    status: status ?? statuses[index % 3],
    activity: null,
    tending: null,
  }));
};

const onLot = (spot: { x: number; z: number }): boolean => {
  return (
    spot.x >= meadowLot.minX &&
    spot.x <= meadowLot.maxX &&
    spot.z >= meadowLot.minZ &&
    spot.z <= meadowLot.maxZ
  );
};

describe("critterPlaces", () => {
  it("sends each critter where its status says: its desk, to you, or to rest", () => {
    expect(critterPlaces(household).map(({ id, place }) => `${id}:${place}`)).toEqual([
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
    const placed = critterPlaces(bringing);
    const front = critterPlaces([household[1]])[0];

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
      const spots = critterPlaces(crowdOf(24, status)).map(({ spot }) => `${spot.x},${spot.z}`);

      expect(new Set(spots).size).toBe(spots.length);
    }
  });

  it("keeps desks in the work yard, so nobody builds through them", () => {
    expect(critterPlaces(household)[0].spot).toEqual(deskSpot(0));

    for (const { x, z } of Array.from({ length: 24 }, (_, slot) => deskSpot(slot))) {
      const under = fixtureUnder(
        { minX: x, maxX: x + 0.01, minZ: z, maxZ: z + 0.01 },
        meadowLot.fixtures,
      );

      expect(under?.name).toBe("the work yard");
    }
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

  it("meets a critter at the bench for a chat its agent was drawn into, unless it's busy", () => {
    const [starter, drawnIn, working] = critterPlaces([
      { id: "pip", status: "complete", activity: null, tending: "social", chatting: true },
      { id: "clover", status: "complete", activity: null, tending: null, chatting: true },
      { id: "bramble", status: "working", activity: null, tending: null, chatting: true },
    ]);

    expect(starter).toMatchObject({ place: "need", pose: "chat", spot: needSeat("social", 0).at });
    expect(drawnIn).toMatchObject({ place: "need", pose: "chat", spot: needSeat("social", 1).at });
    expect(working.place).toBe("desk");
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

/** The crib furnished with `pieces`, standing on open ground and facing +z. */
const furnished = (...pieces: readonly [PlacedFurniture["kind"], number, number][]) => {
  return furnishedHome(
    pieces.map(([kind, x, z], index) => ({ id: `f${index + 1}`, kind, at: p(x, z), rotation: 0 })),
    emptyPlan,
  );
};

const working = (id: string, activity: PlaceableCritter["activity"]): PlaceableCritter => {
  return { id, status: "working", activity, tending: null };
};

const onBreak = (id: string, tending: PlaceableCritter["tending"]): PlaceableCritter => {
  return { id, status: "working", activity: "writing", tending };
};

describe("critterPlaces in a furnished crib", () => {
  it("reads at a bookshelf the household built before going out to the yard's", () => {
    const home = furnished(["bookshelf", 0, 5]);
    const readers = critterPlaces(
      ["a", "b", "c"].map((id) => working(id, "reading")),
      0,
      home,
    );

    expect(readers.map(({ place, furnitureId }) => [place, furnitureId])).toEqual([
      ["furniture", "f1"],
      ["furniture", "f1"],
      ["station", null],
    ]);
    expect(readers[0]).toMatchObject({ pose: "read", spot: home.seats[0].at });
    expect(readers[1].spot).toEqual(home.seats[1].at);
    expect(readers[2].spot).toEqual(standAt(stations.reading, 0));
  });

  it("works at the piece its agent uses through the crib's tools, while there's room", () => {
    const [first, second, third, planner] = critterPlaces(
      [
        { ...working("a", "reading"), workingAt: "f1" },
        { ...working("b", "thinking"), workingAt: "f1" },
        { ...working("c", "reading"), workingAt: "f1" },
        { ...working("d", "writing"), workingAt: "f2" },
      ],
      0,
      furnished(["kanban-board", 0, 5], ["calendar", 3, 5]),
    );

    expect(first).toMatchObject({ place: "furniture", pose: "post", furnitureId: "f1" });
    expect(second).toMatchObject({ place: "furniture", pose: "post", furnitureId: "f1" });
    // The board has room for two; anyone else gets on with its agent's step.
    expect(third).toMatchObject({ place: "station", pose: "read", furnitureId: null });
    expect(planner).toMatchObject({ place: "furniture", pose: "read", furnitureId: "f2" });
  });

  it("naps in a built bed, up off the ground, and sends anyone else to the nap mats", () => {
    const [first, second] = critterPlaces(
      [onBreak("a", "energy"), onBreak("b", "energy")],
      0,
      furnished(["bed", 0, 5]),
    );

    expect(first).toMatchObject({ place: "furniture", pose: "nap", furnitureId: "f1" });
    expect(first.rise).toBeGreaterThan(0);
    expect(second).toMatchObject({ place: "need", rise: 0, spot: needSeat("energy", 0).at });
  });

  it("ponders in an armchair, leaving the beanbag to someone getting cosy", () => {
    const [thinker, cosy] = critterPlaces(
      [working("a", "thinking"), onBreak("b", "comfort")],
      0,
      furnished(["armchair", 0, 5], ["beanbag", 2, 5]),
    );

    expect(thinker).toMatchObject({ place: "furniture", pose: "ponder", furnitureId: "f1" });
    expect(cosy).toMatchObject({ place: "furniture", pose: "cosy", furnitureId: "f2" });
  });

  it("makes a meal at the kitchen's pieces step by step, carrying it from one to the next", () => {
    const omelette = { dish: "omelette", with: ["eggs", "cheese"], startedAt: 100 } as const;
    const home = furnished(
      ["fridge", 0, 5],
      ["mixer", 2, 5],
      ["stove", 4, 5],
      ["kitchen-counter", 6, 5],
      ["dining-table", 0, 1],
      ["sink", 8, 5],
    );
    const at = (minute: number) =>
      critterPlaces(
        [{ ...onBreak("a", "hunger"), cooking: cookingAt(omelette, minute) }],
        0,
        home,
      )[0];

    expect([100, 104, 109, 114, 116, 128].map((minute) => at(minute).furnitureId)).toEqual([
      "f1",
      "f2",
      "f3",
      "f4",
      "f5",
      "f6",
    ]);
    expect([100, 104, 109, 114, 116, 128].map((minute) => at(minute).pose)).toEqual([
      "fetch",
      "stir",
      "stir",
      "serve",
      "eat",
      "wash",
    ]);
    expect([100, 104, 109, 114, 116, 128].map((minute) => at(minute).holding)).toEqual([
      null,
      "groceries",
      "bowl",
      "pan",
      "plate",
      "dirty-plate",
    ]);
  });

  it("eats standing up at the counter with nowhere to sit, and washes up there with no sink", () => {
    const cereal = { dish: "cereal", with: ["cereal", "milk"], startedAt: 0 } as const;
    const home = furnished(["pantry", 0, 5], ["kitchen-counter", 3, 5]);
    const at = (minute: number) =>
      critterPlaces(
        [{ ...onBreak("a", "hunger"), cooking: cookingAt(cereal, minute) }],
        0,
        home,
      )[0];

    expect(at(8)).toMatchObject({ furnitureId: "f2", pose: "eat" });
    expect(at(18)).toMatchObject({ furnitureId: "f2", pose: "wash" });
  });

  it("seats the household together at the table for their meals", () => {
    const meal = { dish: "salad", with: ["lettuce", "tomato"], startedAt: 0 } as const;
    const diners = critterPlaces(
      ["a", "b", "c"].map((id) => ({ ...onBreak(id, "hunger"), cooking: cookingAt(meal, 10) })),
      0,
      furnished(["dining-table", 0, 5]),
    );

    expect(diners.map(({ furnitureId }) => furnitureId)).toEqual(["f1", "f1", "f1"]);
  });

  it("has its meal at the picnic table when the crib can't cook it", () => {
    const curry = { dish: "curry", with: ["chickpeas", "rice"], startedAt: 0 } as const;
    const [critter] = critterPlaces(
      [{ ...onBreak("a", "hunger"), cooking: cookingAt(curry, 10) }],
      0,
      furnished(["fridge", 0, 5]),
    );

    expect(critter).toMatchObject({ place: "need", pose: "snack", spot: needSeat("hunger", 0).at });
  });

  it("keeps resting and waiting critters off ground the furniture covers", () => {
    const home = furnished(["tea-table", 0.4, 4.4], ["toy-chest", 3, 3.6], ["bathtub", -1.4, 3.6]);
    const outdoors = critterPlaces(crowdOf(24), 0, home).filter(
      ({ place }) => place === "rest" || place === "you",
    );

    expect(outdoors.length).toBeGreaterThan(10);
    expect(outdoors.filter(({ spot }) => isTaken(home, spot))).toEqual([]);
  });
});
