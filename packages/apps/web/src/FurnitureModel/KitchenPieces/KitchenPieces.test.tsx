import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it } from "vitest";

import { furnitureSpecs } from "@punktown/crib";
import type { FurnitureKind } from "@punktown/models";

import { named, ofType } from "../../sceneQueries.test-utils";
import { FurnitureModel } from "../FurnitureModel";
import { PaintAs } from "../Paint";

/** Each kitchen piece, its name in the scene, and what shows only while a critter uses it. */
const kitchen: readonly (readonly [FurnitureKind, string, string])[] = [
  ["fridge", "fridge", "fridge door open"],
  ["freezer", "freezer", "freezer lid up"],
  ["pantry", "pantry", "jar out"],
  ["kitchen-counter", "kitchen counter", "chopped carrot"],
  ["mixer", "stand mixer", "batter"],
  ["stove", "stove", "steam"],
  ["oven", "oven", "oven window lit"],
  ["microwave", "microwave", "microwave window lit"],
  ["sink", "sink", "water"],
  ["dining-table", "dining table", "meal"],
];

/** The parts painted to glow, as a lit window or a hot burner is. */
const glowing = (node: { readonly type: string; readonly props: Record<string, unknown> }) =>
  node.type === "MeshToonMaterial" && node.props.emissive !== undefined;

describe("kitchen pieces", () => {
  it.each(kitchen)(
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

  it.each(["fridge", "stove", "oven", "microwave"] as const)(
    "lights the %s only while someone uses it",
    async (kind) => {
      const renderer = await ReactThreeTestRenderer.create(<FurnitureModel kind={kind} />);

      expect(renderer.scene.findAll(glowing)).toHaveLength(0);

      await renderer.update(<FurnitureModel busy kind={kind} />);

      expect(renderer.scene.findAll(glowing).length).toBeGreaterThan(0);
    },
  );

  it("glows every burner on the stove while someone cooks", async () => {
    const renderer = await ReactThreeTestRenderer.create(<FurnitureModel busy kind="stove" />);

    expect(renderer.scene.findAll(named("burner lit"))).toHaveLength(4);
  });

  it("stands a chair at each of the dining table's seats, facing the table", async () => {
    const { seats } = furnitureSpecs["dining-table"];
    const renderer = await ReactThreeTestRenderer.create(<FurnitureModel kind="dining-table" />);
    const chairs = renderer.scene.findAll(named("dining chair"));

    expect(chairs.map(({ props }) => [props.position, props["rotation-y"]])).toEqual(
      seats.map(({ x, z, facing }) => [[x, 0, z], facing]),
    );
  });

  it("paints every part through Paint, so Buy mode can draw any of them as a ghost", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <PaintAs tone="add">
        {kitchen.map(([kind]) => (
          <FurnitureModel busy key={kind} kind={kind} />
        ))}
      </PaintAs>,
    );
    const meshes = renderer.scene.findAll(ofType("Mesh"));

    expect(meshes.length).toBeGreaterThan(0);
    expect(renderer.scene.findAll(ofType("MeshToonMaterial"))).toHaveLength(0);
    expect(
      meshes.filter((mesh) => mesh.allChildren.every((part) => !part.type.endsWith("Material"))),
    ).toEqual([]);
  });
});
