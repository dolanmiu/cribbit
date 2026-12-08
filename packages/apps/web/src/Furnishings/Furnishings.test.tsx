import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it, vi } from "vitest";

import { p } from "../building/planFixtures.test-utils";
import type { PlacedFurniture } from "../furniture/footprint";
import { named, namedLike } from "../sceneQueries.test-utils";
import { Furnishings } from "./Furnishings";

const furniture: readonly PlacedFurniture[] = [
  { id: "f1", kind: "bed", at: p(1, 5), rotation: 0 },
  { id: "f2", kind: "bookshelf", at: p(-2, 3), rotation: Math.PI / 2 },
];

describe("Furnishings", () => {
  it("stands every piece where it was placed, turned as it was left", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings furniture={furniture} lifted={null} onPickUp={null} />,
    );
    const shelf = renderer.scene.find(named("furniture f2"));

    expect(renderer.scene.findAll(namedLike("furniture "))).toHaveLength(2);
    expect(renderer.scene.findAll(named("bed"))).toHaveLength(1);
    expect(shelf.props.position).toEqual([-2, 0, 3]);
    expect(shelf.props["rotation-y"]).toBe(Math.PI / 2);
  });

  it("picks a piece up when clicked in the shop, and leaves it out while it's in hand", async () => {
    const onPickUp = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      <Furnishings furniture={furniture} lifted={null} onPickUp={onPickUp} />,
    );

    await renderer.fireEvent(renderer.scene.find(named("furniture f1")), "onPointerDown", {
      button: 0,
      stopPropagation: () => {},
    });

    expect(onPickUp).toHaveBeenCalledWith(furniture[0]);

    await renderer.update(<Furnishings furniture={furniture} lifted="f1" onPickUp={null} />);

    expect(renderer.scene.findAll(named("furniture f1"))).toHaveLength(0);
    expect(renderer.scene.findAll(named("furniture f2"))).toHaveLength(1);
  });
});
