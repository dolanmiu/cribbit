import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it, vi } from "vitest";

import type { PlanView } from "../building/mode/planViews";
import { named, namedLike } from "../sceneQueries.test-utils";
import { Structures } from "./Structures";

const p = (x: number, z: number) => ({ x, z });

const view: PlanView = {
  walls: [
    {
      id: "w1",
      house: "n1",
      path: [p(0, 0), p(2, 0), p(3, 1)],
      tone: "solid",
      openings: [{ id: "o1", kind: "window", offset: 1, tone: "solid" }],
    },
  ],
  drafts: [
    {
      id: "draft 0",
      house: null,
      path: [p(0, 2), p(2, 2)],
      tone: "add",
      openings: [{ id: "o2", kind: "door", offset: 1, tone: "add" }],
    },
  ],
  posts: [
    { id: "n1", house: "n1", at: p(0, 0), tone: "solid" },
    { id: "draft post 0", house: null, at: p(0, 2), tone: "add" },
  ],
  rooms: [
    {
      id: "room w1:+",
      outline: [p(0, 0), p(2, 0), p(2, 2)],
      area: 2,
    },
  ],
};

const createScene = async (onPointer: Parameters<typeof Structures>[0]["onPointer"] = null) => {
  return ReactThreeTestRenderer.create(<Structures onPointer={onPointer} view={view} />);
};

describe("Structures", () => {
  it("draws walls and drafts with their fittings cut in, posts at joints and room floors", async () => {
    const renderer = await createScene();

    expect(renderer.scene.findAll(namedLike("wall ")).map((node) => node.props.name)).toEqual([
      "wall w1",
      "wall draft 0",
    ]);
    expect(renderer.scene.findAll(named("glass"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("door"))).toHaveLength(1);
    expect(renderer.scene.findAll(namedLike("post "))).toHaveLength(2);
    expect(renderer.scene.findAll(named("room w1:+"))).toHaveLength(1);
    expect(renderer.scene.findAll(namedLike("hit "))).toEqual([]);
  });

  it("draws standing walls cel-shaded and previews as flat, see-through ghosts", async () => {
    const renderer = await createScene();
    const materialOf = (name: string) =>
      (renderer.scene.find(named(name)).instance as unknown as { material: object }).material;

    expect(materialOf("glass")).toMatchObject({ type: "MeshToonMaterial", transparent: true });
    expect(materialOf("door")).toMatchObject({ type: "MeshBasicMaterial", transparent: true });
  });

  it("lets only standing walls report the pointer while building", async () => {
    const onPointer = vi.fn();
    const renderer = await createScene(onPointer);
    const target = renderer.scene.find(named("hit w1"));
    const stopPropagation = vi.fn();
    const point = { x: 1, y: 0.6, z: 0.05 };

    expect(renderer.scene.findAll(namedLike("hit ")).map((node) => node.props.name)).toEqual([
      "hit w1",
    ]);

    await renderer.fireEvent(target, "pointerMove", { point, shiftKey: true, stopPropagation });
    await renderer.fireEvent(target, "pointerDown", {
      point,
      button: 0,
      shiftKey: false,
      stopPropagation,
    });
    await renderer.fireEvent(target, "pointerUp", { stopPropagation });
    await renderer.fireEvent(target, "pointerLeave");

    expect(onPointer.mock.calls.map(([event]) => event)).toEqual([
      { type: "pointerMove", pointer: { at: p(1, 0.05), wall: "w1", shiftKey: true } },
      { type: "pointerDown", pointer: { at: p(1, 0.05), wall: "w1", shiftKey: false } },
      { type: "pointerUp" },
      { type: "pointerLeave" },
    ]);
    // Stopped, so the ground behind a wall never also reacts to it.
    expect(stopPropagation).toHaveBeenCalledTimes(3);
  });

  it("releases each wall's geometry when it is taken down", async () => {
    const renderer = await createScene();
    const geometry = (
      renderer.scene.find(named("glass")).instance as unknown as {
        geometry: { dispose: () => void };
      }
    ).geometry;
    const dispose = vi.spyOn(geometry, "dispose");

    await renderer.update(<Structures onPointer={null} view={{ ...view, walls: [], rooms: [] }} />);

    expect(dispose).toHaveBeenCalled();
  });
});
