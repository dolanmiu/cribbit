import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it, vi } from "vitest";

import type { Lot } from "@cribbit/crib/ground";

import type { Anchor } from "../building/mode/snapping";
import { named, ofType } from "../sceneQueries.test-utils";
import { BuildLayer } from "./BuildLayer";

const lot: Lot = { minX: 0, minZ: 0, maxX: 3, maxZ: 2, fixtures: [] };

const renderLayer = async (marker: Anchor | null = null, on: Lot = lot) => {
  const onPointer = vi.fn();
  const renderer = await ReactThreeTestRenderer.create(
    <BuildLayer lot={on} marker={marker} onPointer={onPointer} />,
  );

  return { renderer, onPointer, ground: renderer.scene.find(named("ground picker")) };
};

describe("BuildLayer", () => {
  it("outlines the lot on a pale pad, with no grid", async () => {
    const { renderer } = await renderLayer();
    const pad = renderer.scene.find(named("lot pad"));

    expect(pad.findAll(ofType("LineLoop"))).toHaveLength(1);
    expect(pad.findAll(ofType("LineSegments"))).toEqual([]);
  });

  it("rings each of the meadow's own things on the pad, where walls stop", async () => {
    const { renderer } = await renderLayer(null, {
      ...lot,
      fixtures: [
        {
          name: "the pond",
          shape: { kind: "oval", at: { x: 1, z: 1 }, radiusX: 0.5, radiusZ: 0.3 },
        },
        { name: "the shed", shape: { kind: "box", minX: 2, maxX: 3, minZ: 0, maxZ: 1 } },
      ],
    });
    const pad = renderer.scene.find(named("lot pad"));

    expect(pad.findAll(ofType("LineLoop")).map(({ instance }) => instance.name)).toEqual([
      "",
      "the pond kept clear",
      "the shed kept clear",
    ]);
  });

  it("turns pointer gestures on the ground into plan events", async () => {
    const { renderer, ground, onPointer } = await renderLayer();
    const point = { x: 1.2, y: 0, z: 0.4 };
    const stopPropagation = vi.fn();

    await renderer.fireEvent(ground, "pointerMove", { point, shiftKey: false, stopPropagation });
    await renderer.fireEvent(ground, "pointerDown", {
      point,
      button: 0,
      shiftKey: true,
      stopPropagation,
    });
    await renderer.fireEvent(ground, "pointerDown", {
      point,
      button: 2,
      shiftKey: false,
      stopPropagation,
    });
    await renderer.fireEvent(ground, "pointerUp", { stopPropagation });
    await renderer.fireEvent(ground, "pointerLeave");

    expect(onPointer.mock.calls.map(([event]) => event)).toEqual([
      { type: "pointerMove", pointer: { at: { x: 1.2, z: 0.4 }, wall: null, shiftKey: false } },
      { type: "pointerDown", pointer: { at: { x: 1.2, z: 0.4 }, wall: null, shiftKey: true } },
      { type: "pointerUp" },
      { type: "pointerLeave" },
    ]);
  });

  it("marks where a wall would end, filled in when it joins something", async () => {
    const { renderer: free } = await renderLayer({ at: { x: 2, z: 1 }, joined: false });
    const { renderer: joined } = await renderLayer({ at: { x: 2, z: 1 }, joined: true });
    const freeMarker = free.scene.find(named("cursor marker"));

    expect(freeMarker.instance.position.toArray()).toEqual([2, 0.07, 1]);
    expect(freeMarker.findAll(ofType("Mesh"))).toHaveLength(1);
    expect(joined.scene.find(named("joined marker")).findAll(ofType("Mesh"))).toHaveLength(2);
    expect((await renderLayer()).renderer.scene.findAll(named("cursor marker"))).toEqual([]);
  });
});
