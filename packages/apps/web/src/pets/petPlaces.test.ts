import { describe, expect, it } from "vitest";

import { petDoingAt, type StoredPet } from "@cribbit/crib";

import { distance } from "../building/geometry/vec2";
import { fixtureUnder } from "../building/lot/fixtures";
import { meadowLot } from "../building/lot/meadowLot";
import { emptyPlan } from "../building/plan/buildPlan";
import { towardYou } from "../critters/places/critterPlaces";
import { furnishedHome, isTaken, unfurnished } from "../critters/places/furnishedHome";
import { groundBlockers } from "../critters/walking/meadowGrounds";
import type { PlacedFurniture } from "../furniture/footprint";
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

describe("petHaunts", () => {
  it("keeps to open ground near the home's furniture, off the meadow's fixtures", () => {
    const home = furnishedHome([sofa], emptyPlan);
    const haunts = petHaunts(home, groundBlockers(3, [sofa]));
    const bare = petHaunts(unfurnished, groundBlockers(3));

    expect(haunts.length).toBeGreaterThan(8);
    for (const spot of haunts) {
      expect(isTaken(home, spot)).toBe(false);
      expect(
        fixtureUnder(
          { minX: spot.x - 0.3, maxX: spot.x + 0.3, minZ: spot.z - 0.3, maxZ: spot.z + 0.3 },
          meadowLot.fixtures,
        ),
      ).toBeNull();
    }
    expect(distance(haunts[0], sofa.at)).toBeLessThan(distance(bare[0], sofa.at));
  });
});

describe("petPlaces", () => {
  const haunts = petHaunts(unfurnished, groundBlockers(3));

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
