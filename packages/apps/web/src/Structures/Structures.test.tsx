import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it, vi } from "vitest";

import { emptyPlan } from "@punktown/crib/ground";

import { built, fitted, p, square, wallBetween } from "../building/planFixtures.test-utils";
import { named, namedLike } from "../sceneQueries.test-utils";
import { Structures } from "./Structures";

/** A room drawn by hand, with a window at the front and a door at the side. */
const room = built(square(0, 0, 2));
const plan = fitted(
  fitted(room, wallBetween(room, p(0, 0), p(2, 0)), "window", 1),
  wallBetween(room, p(2, 0), p(2, 2)),
  "door",
  1,
);

describe("Structures", () => {
  it("still draws walls from before building was by the block, fittings, posts, floors and all", async () => {
    const renderer = await ReactThreeTestRenderer.create(<Structures plan={plan} />);

    expect(renderer.scene.findAll(namedLike("wall "))).toHaveLength(4);
    expect(renderer.scene.findAll(named("glass"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("door"))).toHaveLength(1);
    expect(renderer.scene.findAll(namedLike("post "))).toHaveLength(4);
    expect(renderer.scene.findAll(namedLike("room "))).toHaveLength(1);
  });

  it("draws them cel-shaded, with see-through glass", async () => {
    const renderer = await ReactThreeTestRenderer.create(<Structures plan={plan} />);

    expect(
      (renderer.scene.find(named("glass")).instance as unknown as { material: object }).material,
    ).toMatchObject({ type: "MeshToonMaterial", transparent: true });
  });

  it("releases each wall's geometry when it is taken down", async () => {
    const renderer = await ReactThreeTestRenderer.create(<Structures plan={plan} />);
    const { geometry } = renderer.scene.find(named("glass")).instance as unknown as {
      geometry: { dispose: () => void };
    };
    const dispose = vi.spyOn(geometry, "dispose");

    await renderer.update(<Structures plan={emptyPlan} />);

    expect(dispose).toHaveBeenCalled();
    expect(renderer.scene.findAll(namedLike("wall "))).toEqual([]);
  });
});
