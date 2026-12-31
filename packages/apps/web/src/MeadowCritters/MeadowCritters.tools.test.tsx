import { describe, expect, it } from "vitest";

import { distance, furnishedHome, type PlacedFurniture } from "@punktown/crib/ground";
import { island } from "@punktown/crib/testing/sampleTown";

import { named } from "../sceneQueries.test-utils";
import {
  createMeadow,
  errandIn,
  meadowOf,
  meadowOn,
  pipSlot,
  yard,
} from "./MeadowCritters.test-utils";

describe("MeadowCritters, using their agents' tools", () => {
  it("walks a critter to where its agent's tool is used, to be there just as the tool starts", async () => {
    const { renderer, whereIsPip } = await createMeadow("working");
    const { stand } = yard.stations.bookshelf!;

    expect(renderer.scene.findAll(named("book out"))).toHaveLength(0);

    await renderer.update(meadowOn(errandIn("bookshelf", 3)));
    await renderer.advanceFrames(27, 0.1);

    expect(distance(whereIsPip(), stand)).toBeGreaterThan(0.1);

    await renderer.advanceFrames(5, 0.1);

    expect(distance(whereIsPip(), stand)).toBeLessThan(0.01);
    expect(renderer.scene.findAll(named("book out"))).toHaveLength(1);

    await renderer.update(meadowOf("working"));
    await renderer.advanceFrames(120, 0.1);

    expect(whereIsPip()).toEqual(yard.desks[pipSlot].spot);
  });

  it("uses a tool at the piece the household built, and shows that one in use", async () => {
    const shelf: PlacedFurniture = { id: "f1", kind: "bookshelf", at: { x: 0, z: 5 }, rotation: 0 };
    const [{ at, facing }] = furnishedHome([shelf], island).seats;
    const { renderer, whereIsPip } = await createMeadow("working", [], null, [shelf]);

    await renderer.update(
      meadowOn({ ...errandIn("bookshelf", 2), yard: null, spot: at, facing }, "f1", [shelf]),
    );
    await renderer.advanceFrames(30, 0.1);

    expect(distance(whereIsPip(), at)).toBeLessThan(0.01);
    expect(renderer.scene.find(named("furniture f1")).findAll(named("book out"))).toHaveLength(1);
    expect(renderer.scene.find(named("stations")).findAll(named("book out"))).toHaveLength(0);
  });

  it("shows each station in use while someone's there", async () => {
    const { renderer } = await createMeadow("working");
    const inUse = ["open drawer", "lamp lit", "flag up"];

    expect(inUse.flatMap((name) => renderer.scene.findAll(named(name)))).toHaveLength(0);

    for (const [yard, sign] of [
      ["filing-cabinet", "open drawer"],
      ["workbench", "lamp lit"],
      ["letterbox", "flag up"],
    ] as const) {
      await renderer.update(meadowOn(errandIn(yard, 3)));

      expect(renderer.scene.findAll(named(sign))).toHaveLength(1);
    }
  });
});
