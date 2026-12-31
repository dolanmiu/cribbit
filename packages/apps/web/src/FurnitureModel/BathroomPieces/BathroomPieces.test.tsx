import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it } from "vitest";

import type { FurnitureKind } from "@punktown/models";

import { named } from "../../sceneQueries.test-utils";
import { FurnitureModel } from "../FurnitureModel";

/** Each washing piece, its name in the scene, and what shows only while a critter uses it. */
const washing: readonly (readonly [FurnitureKind, string, string])[] = [
  ["bathtub", "bathtub", "foam"],
  ["shower", "shower", "water running"],
  ["basin", "basin", "tap running"],
];

describe("bathroom pieces", () => {
  it.each(washing)(
    "draws the %s, showing it in use only while it is",
    async (kind, name, inUse) => {
      const renderer = await ReactThreeTestRenderer.create(<FurnitureModel kind={kind} />);

      expect(renderer.scene.findAll(named(name))).toHaveLength(1);
      expect(renderer.scene.findAll(named(inUse))).toHaveLength(0);

      await renderer.update(<FurnitureModel busy kind={kind} />);

      expect(renderer.scene.findAll(named(name))).toHaveLength(1);
      expect(renderer.scene.findAll(named(inUse))).toHaveLength(1);
    },
  );

  it("mists the shower's glass over while someone showers", async () => {
    const renderer = await ReactThreeTestRenderer.create(<FurnitureModel kind="shower" />);

    expect(renderer.scene.findAll(named("glass"))).toHaveLength(1);

    await renderer.update(<FurnitureModel busy kind="shower" />);

    expect(renderer.scene.findAll(named("glass"))).toHaveLength(0);
    expect(renderer.scene.findAll(named("steamed glass"))).toHaveLength(1);
  });

  it("is short a towel while someone dries off with it", async () => {
    const renderer = await ReactThreeTestRenderer.create(<FurnitureModel kind="towel-rail" />);

    expect(renderer.scene.findAll(named("towel rail"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("towel"))).toHaveLength(3);

    await renderer.update(<FurnitureModel busy kind="towel-rail" />);

    expect(renderer.scene.findAll(named("towel"))).toHaveLength(2);
  });
});
