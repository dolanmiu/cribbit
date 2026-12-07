import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it, vi } from "vitest";

import type { PostView, WallView } from "../building/mode/wallViews";
import { createSegment } from "../building/walls/wallSegment";
import { named, namedLike } from "../sceneQueries.test-utils";
import { Structures } from "./Structures";

const walls: WallView[] = [
  {
    key: "0,0:1,0",
    segment: createSegment({ x: 0, z: 0 }, { x: 1, z: 0 }),
    opening: "window",
    tone: "solid",
  },
  {
    key: "1,0:2,1",
    segment: createSegment({ x: 1, z: 0 }, { x: 2, z: 1 }),
    opening: "door",
    tone: "add",
  },
];

const posts: PostView[] = [
  { key: "0,0", point: { x: 0, z: 0 }, tone: "solid" },
  { key: "2,1", point: { x: 2, z: 1 }, tone: "add" },
];

describe("Structures", () => {
  it("draws each wall with its fitting cut in, and a post on each corner", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Structures onWallEvent={null} posts={posts} walls={walls} />,
    );

    expect(renderer.scene.findAll(namedLike("wall ")).map((node) => node.props.name)).toEqual([
      "wall 0,0:1,0",
      "wall 1,0:2,1",
    ]);
    expect(renderer.scene.findAll(named("door"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("glass"))).toHaveLength(1);
    expect(renderer.scene.findAll(namedLike("post "))).toHaveLength(2);
    expect(renderer.scene.findAll(namedLike("hit "))).toEqual([]);
  });

  it("draws standing walls cel-shaded and previews as flat, see-through ghosts", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Structures onWallEvent={null} posts={posts} walls={walls} />,
    );
    const materialOf = (name: string) =>
      (renderer.scene.find(named(name)).instance as unknown as { material: object }).material;

    expect(materialOf("glass")).toMatchObject({ type: "MeshToonMaterial", transparent: true });
    expect(materialOf("door")).toMatchObject({ type: "MeshBasicMaterial", transparent: true });
  });

  it("reports which wall the pointer is over while a tool can act on walls", async () => {
    const onWallEvent = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      <Structures onWallEvent={onWallEvent} posts={posts} walls={walls} />,
    );
    const target = renderer.scene.find(named("hit 0,0:1,0"));
    const stopPropagation = vi.fn();

    await renderer.fireEvent(target, "pointerOver");
    await renderer.fireEvent(target, "pointerMove", { stopPropagation });
    await renderer.fireEvent(target, "pointerDown", { stopPropagation });
    await renderer.fireEvent(target, "click", { stopPropagation });
    await renderer.fireEvent(target, "pointerOut");

    expect(onWallEvent.mock.calls.map(([event]) => event)).toEqual([
      { type: "hoverWall", key: "0,0:1,0" },
      { type: "clickWall", key: "0,0:1,0" },
      { type: "leaveWall", key: "0,0:1,0" },
    ]);
    // Stopped, so the ground behind a wall never also reacts to it.
    expect(stopPropagation).toHaveBeenCalledTimes(3);
  });
});
