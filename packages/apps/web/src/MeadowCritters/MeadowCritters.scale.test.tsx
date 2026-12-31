import ReactThreeTestRenderer from "@react-three/test-renderer";
import { Box3, type Object3D, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import {
  critterReach,
  deskReach,
  groundSize,
  householdScale,
  openingSpecs,
} from "@punktown/crib/ground";
import { furnitureKinds } from "@punktown/models";

import { named, namedLike } from "../sceneQueries.test-utils";
import { townSize } from "../town/size";
import { Furnishings } from "./Furnishings/Furnishings";
import { household, meadowOf } from "./MeadowCritters.test-utils";

/** How much room something takes as it's drawn, squared up to the way it faces. */
const roomOf = (thing: Object3D): Vector3 => {
  thing.rotation.set(0, 0, 0);
  thing.updateWorldMatrix(true, true);

  return new Box3().setFromObject(thing, true).getSize(new Vector3());
};

describe("the household's scale", () => {
  it("fits every kind of critter through a door, ears and all", async () => {
    const renderer = await ReactThreeTestRenderer.create(meadowOf("complete"));

    expect(new Set(household.map(({ species }) => species)).size).toBe(3);

    for (const { id } of household) {
      const critter = renderer.scene.find(named(`critter ${id}`)).instance as unknown as Object3D;
      const figure = critter.children[0];

      critter.rotation.set(0, 0, 0);

      const { x, y, z } = roomOf(figure);

      expect(x).toBeLessThan(openingSpecs.door.width);
      expect(y).toBeLessThan(openingSpecs.door.head);
      // No wider than whoever finds it a seat by a wall takes it to be.
      expect(Math.max(x, z) / 2).toBeLessThanOrEqual(critterReach * householdScale + 0.01);
      // And still big enough to look at home in one.
      expect(y).toBeGreaterThan(openingSpecs.door.head / 2);
    }
  });

  it("stands every piece of furniture under a ceiling, on the ground it's said to take", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings
        boards={{ layouts: [], cards: [] }}
        busy={new Set()}
        chosen={null}
        furniture={furnitureKinds.map((kind) => ({
          id: kind,
          kind,
          at: { x: 0, z: 0 },
          rotation: 0,
        }))}
        hooks={[]}
        lifted={null}
        onPiece={null}
        sheets={[]}
        tanks={new Map()}
      />,
    );

    for (const kind of furnitureKinds) {
      const piece = renderer.scene.find(named(`furniture ${kind}`));
      const { x, y } = roomOf(piece.instance as unknown as Object3D);

      expect(y, kind).toBeLessThan(townSize.storey);
      expect(x, kind).toBeLessThan(groundSize(kind, 0).width + 0.05);
    }
  });

  it("puts a critter's desk within its reach", async () => {
    const renderer = await ReactThreeTestRenderer.create(meadowOf("working"));
    const desk = renderer.scene.findAll(namedLike("desk "))[0].instance as unknown as Object3D;

    expect(roomOf(desk).z / 2).toBeLessThan(deskReach);
  });
});
