import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it, vi } from "vitest";

import type { Lot } from "../building/grid/lot";
import { named, ofType } from "../sceneQueries.test-utils";
import { BuildLayer } from "./BuildLayer";

const lot: Lot = { minX: 0, minZ: 0, maxX: 3, maxZ: 2 };

async function renderLayer(marker: { x: number; z: number } | null = null) {
  const onGroundEvent = vi.fn();
  const renderer = await ReactThreeTestRenderer.create(
    <BuildLayer lot={lot} marker={marker} onGroundEvent={onGroundEvent} />,
  );

  return { renderer, onGroundEvent, ground: renderer.scene.find(named("ground picker")) };
}

describe("BuildLayer", () => {
  it("lays the grid over the lot", async () => {
    const { renderer } = await renderLayer();

    expect(renderer.scene.find(named("lot grid")).findAll(ofType("LineSegments"))).toHaveLength(1);
  });

  it("turns pointer gestures on the ground into ground events", async () => {
    const { renderer, ground, onGroundEvent } = await renderLayer();
    const point = { x: 1.2, y: 0, z: 0.4 };

    await renderer.fireEvent(ground, "pointerMove", { point });
    await renderer.fireEvent(ground, "pointerDown", { point, button: 0 });
    await renderer.fireEvent(ground, "pointerUp");
    await renderer.fireEvent(ground, "pointerLeave");

    expect(onGroundEvent.mock.calls.map(([event]) => event)).toEqual([
      { type: "hoverGround", point: { x: 1.2, z: 0.4 } },
      { type: "pressGround", point: { x: 1.2, z: 0.4 } },
      { type: "releaseGround" },
      { type: "leaveGround" },
    ]);
  });

  it("leaves other mouse buttons to the browser", async () => {
    const { renderer, ground, onGroundEvent } = await renderLayer();

    await renderer.fireEvent(ground, "pointerDown", { point: { x: 1, y: 0, z: 1 }, button: 2 });

    expect(onGroundEvent).not.toHaveBeenCalled();
  });

  it("marks the corner a run starts or ends at", async () => {
    const { renderer } = await renderLayer({ x: 2, z: 1 });
    const marker = renderer.scene.find(named("corner marker"));

    expect(marker.instance.position.toArray()).toEqual([2, 0.05, 1]);
    expect((await renderLayer()).renderer.scene.findAll(named("corner marker"))).toEqual([]);
  });
});
