import { describe, expect, it } from "vitest";

import { petDoingAt, type StoredPet } from "@punktown/crib";
import {
  cribFloors,
  distance,
  emptyPlan,
  furnishedHome,
  isAfloat,
  isStepBlocked,
  isTaken,
  type PlacedFurniture,
  unfurnished,
  yardOf,
} from "@punktown/crib/ground";
import { island, nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { towardYou } from "../critters/places/critterPlaces";
import { petHaunts, petPlaces } from "./petPlaces";

const sofa: PlacedFurniture = { id: "sofa", kind: "sofa", at: { x: 3, z: 5 }, rotation: 0 };

const pet = (id: string, fedAt = 0): StoredPet => ({
  id,
  name: id,
  species: "cat",
  coat: "tabby",
  adoptedAt: 0,
  fedAt,
  ate: "tuna-tin",
});

/** A small island at the front of the meadow, with a house on it. */
const home = {
  town: townWith({ [nearPlots[8]]: 1 }, [], nearPlots.slice(0, 90)),
  drawn: emptyPlan,
};

/** Where pets go about on it, with `pieces` out. */
const hauntsWith = (pieces: readonly PlacedFurniture[]) =>
  petHaunts(
    pieces.length === 0 ? unfurnished : furnishedHome(pieces, island),
    cribFloors(home, pieces, yardOf(home, pieces, 3)).blockers[0],
    home.town,
  );

describe("petHaunts", () => {
  it("keeps to dry, open ground near the home's furniture, clear of everything", () => {
    const furnished = furnishedHome([sofa], island);
    const {
      blockers: [blockers],
    } = cribFloors(home, [sofa], yardOf(home, [sofa], 3));
    const haunts = hauntsWith([sofa]);

    expect(haunts.length).toBeGreaterThan(8);
    for (const spot of haunts) {
      expect(isTaken(furnished, spot)).toBe(false);
      expect(isAfloat(home.town, spot)).toBe(false);
      // Room to sit, with nothing within a paw's reach either way.
      expect(
        isStepBlocked(blockers, { x: spot.x - 0.2, z: spot.z }, { x: spot.x + 0.2, z: spot.z }),
      ).toBe(false);
    }
    expect(distance(haunts[0], sofa.at)).toBeLessThan(distance(hauntsWith([])[0], sofa.at));
  });
});

describe("petPlaces", () => {
  const haunts = hauntsWith([]);

  it("puts a pet that's eating at its bowl, facing you, with its food", () => {
    const [mochi] = [pet("mochi", 100)];
    const [placed] = petPlaces([mochi], [petDoingAt(mochi, [], true, 105)], haunts, 105);

    expect(placed).toMatchObject({ pose: "eat", food: "tuna-tin", facing: towardYou });
    expect(placed.spot).toEqual(haunts[0]);
  });

  it("gives every pet a bowl of its own, and the same place for everyone", () => {
    const pets = [pet("a"), pet("b")];
    const doings = pets.map((each) => petDoingAt(each, [], false, 20 * 60));
    const places = petPlaces(pets, doings, haunts, 20 * 60);

    expect(places.map(({ pose }) => pose)).toEqual(["beg", "beg"]);
    expect(distance(places[0].spot, places[1].spot)).toBeGreaterThan(0.5);
    expect(petPlaces(pets, doings, haunts, 20 * 60)).toEqual(places);
  });

  it("brings out a pet's toy while it plays", () => {
    const mochi = pet("mochi", 10_000);
    const minutes = Array.from({ length: 6 * 60 }, (_, minute) => 10_100 + minute);
    const playing = minutes.find(
      (minute) => petDoingAt(mochi, ["yarn-ball"], true, minute).kind === "playing",
    );

    expect(playing).toBeDefined();

    const minute = playing ?? 0;
    const [placed] = petPlaces(
      [mochi],
      [petDoingAt(mochi, ["yarn-ball"], true, minute)],
      haunts,
      minute,
    );

    expect(placed).toMatchObject({ pose: "play", toy: "yarn-ball" });
  });
});
