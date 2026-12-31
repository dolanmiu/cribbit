import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it, vi } from "vitest";

import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import type { Ghost } from "../building/tools/buildView";
import { named, namedLike, ofType } from "../sceneQueries.test-utils";
import { paintLooks } from "../town/look/paints";
import { BuildLayer } from "./BuildLayer";

const town = townWith({}, [], nearPlots.slice(0, 20));

const outline = [
  { x: 0, z: 0 },
  { x: 1.5, z: 0 },
  { x: 1.5, z: 1.5 },
  { x: 0, z: 1.5 },
];

const house: Ghost = { outline, low: 0, high: 1.25, doing: "adding" };

const renderLayer = async (ghost: Ghost | null = null) => {
  const onPointer = vi.fn();
  const renderer = await ReactThreeTestRenderer.create(
    <BuildLayer ghost={ghost} onPointer={onPointer} paint="mint" town={town} />,
  );

  return { renderer, onPointer, ground: renderer.scene.find(named("ground picker")) };
};

/** A pointer event on the meadow, looking straight down from (3, 10, 4). */
const pointing = (over: object = {}) => ({
  button: 0,
  clientX: 100,
  clientY: 100,
  shiftKey: false,
  ray: { origin: { x: 3, y: 10, z: 4 }, direction: { x: 0, y: -1, z: 0 } },
  ...over,
});

const ray = { from: { x: 3, y: 10, z: 4 }, way: { x: 0, y: -1, z: 0 } };

describe("BuildLayer", () => {
  it("lays the lie of the plots over the land and the sea", async () => {
    const { renderer } = await renderLayer();

    expect(renderer.scene.find(named("plot lines")).findAll(ofType("LineSegments"))).toHaveLength(
      2,
    );
    expect(renderer.scene.findAll(namedLike("ghost "))).toEqual([]);
  });

  it("shows a block about to be built in the paint in hand, and one about to go in terracotta", async () => {
    const { renderer } = await renderLayer(house);
    const colourOf = (name: string) =>
      renderer.scene.find(named(name)).findAll(ofType("MeshBasicMaterial"))[0].props.color;

    expect(colourOf("ghost adding")).toBe(paintLooks.mint.wall);

    await renderer.update(
      <BuildLayer
        ghost={{ ...house, doing: "removing" }}
        onPointer={vi.fn()}
        paint="mint"
        town={town}
      />,
    );

    expect(colourOf("ghost removing")).toBe("#b4756b");
  });

  it("passes on where the pointer is looking, wherever it goes", async () => {
    const { renderer, ground, onPointer } = await renderLayer();

    await renderer.fireEvent(ground, "pointerMove", pointing());
    await renderer.fireEvent(ground, "pointerDown", pointing({ shiftKey: true }));
    await renderer.fireEvent(ground, "pointerUp", pointing());
    await renderer.fireEvent(ground, "pointerLeave");

    expect(onPointer.mock.calls.map(([event]) => event)).toEqual([
      { type: "pointerMove", pointer: { ray, erasing: false } },
      { type: "pointerDown", pointer: { ray, erasing: true } },
      { type: "pointerUp" },
      { type: "pointerLeave" },
    ]);
  });

  it("takes away with a click of the other button, and leaves a drag of it to turn the view", async () => {
    const { renderer, ground, onPointer } = await renderLayer();

    await renderer.fireEvent(ground, "pointerDown", pointing({ button: 2 }));
    await renderer.fireEvent(ground, "pointerUp", pointing({ button: 2, clientX: 160 }));

    expect(onPointer).not.toHaveBeenCalled();

    await renderer.fireEvent(ground, "pointerDown", pointing({ button: 2 }));
    await renderer.fireEvent(ground, "pointerUp", pointing({ button: 2, clientX: 102 }));

    expect(onPointer.mock.calls.map(([event]) => event)).toEqual([
      { type: "pointerDown", pointer: { ray, erasing: true } },
      { type: "pointerUp" },
      { type: "pointerMove", pointer: { ray, erasing: false } },
    ]);
  });
});
