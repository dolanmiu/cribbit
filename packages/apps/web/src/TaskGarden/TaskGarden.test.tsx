import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it, vi } from "vitest";

import type { QueuedTask } from "@punktown/crib";
import type { StoredKeepsake } from "@punktown/crib/firestore";
import { olderTaskDefaults } from "@punktown/models";

import { named, namedLike } from "../sceneQueries.test-utils";
import { TaskGarden } from "./TaskGarden";

const task = (id: string, state: QueuedTask["state"], finishedAgoMs = 60_000): QueuedTask => {
  return {
    id,
    critterId: "pip",
    title: `Task ${id}`,
    state,
    order: 1,
    updatedAtMs: Date.now() - finishedAgoMs,
    ...olderTaskDefaults,
  };
};

const notes: StoredKeepsake = {
  id: "k1",
  taskId: "done-1",
  critterId: "pip",
  title: "Notes",
  place: "file",
  where: "/home/sam/notes.md",
  leftAtMs: Date.now(),
};

const tasks = [task("done-1", "done"), task("done-2", "done"), task("busy", "active")];

describe("TaskGarden", () => {
  it("blooms a flower for each finished task, tagging those with a keepsake", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <TaskGarden
        at={{ x: 2, z: 3 }}
        chosen={null}
        keepsakes={[notes]}
        onFlower={null}
        tasks={tasks}
      />,
    );

    expect(renderer.scene.findAll(named("garden bed"))).toHaveLength(1);
    expect(renderer.scene.findAll(namedLike("flower ")).map(({ props }) => props.name)).toEqual(
      expect.arrayContaining(["flower done-1", "flower done-2"]),
    );
    expect(renderer.scene.findAll(namedLike("flower "))).toHaveLength(2);
    expect(renderer.scene.find(named("flower done-1")).findAll(named("keepsake tag"))).toHaveLength(
      1,
    );
    expect(renderer.scene.find(named("flower done-2")).findAll(named("keepsake tag"))).toHaveLength(
      0,
    );
  });

  it("lies where there's land for it, and nowhere while there's none", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <TaskGarden at={{ x: 2, z: 3 }} chosen={null} keepsakes={[]} onFlower={null} tasks={tasks} />,
    );
    const { x, z } = renderer.scene.children[0].instance.position;

    expect({ x, z }).toEqual({ x: 2, z: 3 });

    await renderer.update(
      <TaskGarden at={null} chosen={null} keepsakes={[]} onFlower={null} tasks={tasks} />,
    );

    expect(renderer.scene.children).toHaveLength(0);
  });

  it("lets go of flowers past their week", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <TaskGarden
        at={{ x: 2, z: 3 }}
        chosen={null}
        keepsakes={[]}
        onFlower={null}
        tasks={[task("old", "done", 8 * 24 * 60 * 60_000)]}
      />,
    );

    expect(renderer.scene.findAll(namedLike("flower "))).toHaveLength(0);
  });

  it("opens a flower's card when clicked, and rings the one that's open", async () => {
    const onFlower = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      <TaskGarden
        at={{ x: 2, z: 3 }}
        chosen="done-2"
        keepsakes={[]}
        onFlower={onFlower}
        tasks={tasks}
      />,
    );

    await renderer.fireEvent(renderer.scene.find(named("flower done-1")), "onClick", {
      delta: 0,
      stopPropagation: () => {},
    });

    expect(onFlower).toHaveBeenCalledWith("done-1");
    expect(renderer.scene.findAll(named("chosen ring"))).toHaveLength(1);
    expect(renderer.scene.find(named("flower done-2")).findAll(named("chosen ring"))).toHaveLength(
      1,
    );
  });
});
