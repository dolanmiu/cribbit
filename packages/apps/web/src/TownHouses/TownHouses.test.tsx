import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { InstancedMesh } from "three";
import { describe, expect, it, vi } from "vitest";

import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { named, namedLike } from "../sceneQueries.test-utils";
import { planTown } from "../town/raiseTown";
import { ChimneySmoke } from "./ChimneySmoke/ChimneySmoke";
import type { Opening } from "./openHouses";
import { TownHouses } from "./TownHouses";

vi.mock("../town/raiseTown", { spy: true });

const [first, second] = [nearPlots[0], nearPlots[60]];
/** What a house looked into at its ground floor is asked for, or nothing while it's shut. */
const shut = () => null;
const inside: Opening = { floor: 0, capped: false };

const createTown = (town: ReturnType<typeof townWith>) =>
  ReactThreeTestRenderer.create(
    <TownHouses flights={[]} openingOf={shut} timeZone={null} town={town} />,
  );

describe("TownHouses", () => {
  it("draws a house where one's asked for, and leaves the rest as they were", async () => {
    const renderer = await createTown(townWith({ [first]: 1 }));
    const housesIn = () => renderer.scene.findAll(namedLike("house "));

    expect(housesIn()).toHaveLength(1);

    const { name } = housesIn()[0].props;
    const walls = () =>
      (
        renderer.scene.find(named(name as string)).find(named("brick")).instance as unknown as {
          geometry: object;
        }
      ).geometry;
    const before = walls();

    await renderer.update(
      <TownHouses
        flights={[]}
        openingOf={shut}
        timeZone={null}
        town={townWith({ [first]: 1, [second]: 1 })}
      />,
    );

    expect(housesIn()).toHaveLength(2);
    expect(walls() === before).toBe(true);
  });

  it("frees a house's geometry when it's taken away", async () => {
    const renderer = await createTown(townWith({ [first]: 1 }));
    const { geometry } = renderer.scene.find(namedLike("house ")).find(named("brick"))
      .instance as unknown as { geometry: { dispose: () => void } };
    const dispose = vi.spyOn(geometry, "dispose");

    await renderer.update(
      <TownHouses flights={[]} openingOf={shut} timeZone={null} town={townWith({})} />,
    );

    expect(dispose).toHaveBeenCalled();
    expect(renderer.scene.findAll(namedLike("house "))).toEqual([]);
    expect(planTown).toHaveBeenCalledTimes(2);
  });

  it("puts tops on its walls where they're cut through, only while it's open", async () => {
    const open = { current: true };
    const renderer = await ReactThreeTestRenderer.create(
      <TownHouses
        flights={[]}
        openingOf={() => (open.current ? inside : null)}
        timeZone={null}
        town={townWith({ [first]: 2 })}
      />,
    );
    const isSolid = () =>
      renderer.scene.find(namedLike("house ")).find(named("cut")).instance
        .visible as unknown as boolean;

    expect(isSolid()).toBe(false);

    await renderer.advanceFrames(5, 0.1);
    expect(isSolid()).toBe(true);

    open.current = false;
    await renderer.advanceFrames(2, 0.1);
    expect(isSolid()).toBe(true);

    await renderer.advanceFrames(20, 0.1);
    expect(isSolid()).toBe(false);
  });
});

describe("a house opening up", () => {
  it("says how far it has got, floor by floor, and nothing while it's shut", async () => {
    const looking: { at: Opening | null } = { at: null };
    const reached = vi.fn<(id: string, level: number) => void>();
    const renderer = await ReactThreeTestRenderer.create(
      <TownHouses
        flights={[]}
        onLevel={reached}
        openingOf={() => looking.at}
        timeZone={null}
        town={townWith({ [first]: 2 })}
      />,
    );
    const { name } = renderer.scene.find(namedLike("house ")).props;
    const levels = () => reached.mock.calls.filter(([id]) => id === name).map(([, level]) => level);

    await renderer.advanceFrames(2, 0.02);
    expect(levels()).toEqual([]);

    looking.at = inside;
    await renderer.advanceFrames(2, 0.02);
    expect(levels().at(-1)).toBe(0);

    looking.at = { floor: 1, capped: false };
    await renderer.advanceFrames(2, 0.02);
    expect(levels().at(-1)).toBeGreaterThan(0);
    expect(levels().at(-1)).toBeLessThan(0.5);

    await renderer.advanceFrames(100, 0.05);
    expect(levels().at(-1)).toBe(1);
  });
});

describe("ChimneySmoke", () => {
  const building = {
    id: "house 1",
    opensWith: ["house 1"],
    key: "",
    raise: vi.fn(),
    smoking: [[1, 3, 2]] as const,
    turning: [],
  };
  /** How wide each puff is drawn. */
  const sizesIn = (mesh: InstancedMesh) =>
    Array.from({ length: mesh.count }, (_, puff) => mesh.instanceMatrix.array[puff * 16]);

  it("puffs over each chimney with a fire lit, and stops while its roof is off", async () => {
    const open = { current: false };
    const renderer = await ReactThreeTestRenderer.create(
      <ChimneySmoke
        buildings={[building]}
        darkness={0}
        openingOf={() => (open.current ? inside : null)}
      />,
    );
    const smoke = renderer.scene.find(named("smoke")).instance as unknown as InstancedMesh;

    await renderer.advanceFrames(1, 0.1);

    expect(sizesIn(smoke).some((size) => size > 0)).toBe(true);
    expect(Array.from(smoke.instanceMatrix.array).filter((_, at) => at % 16 === 13)).toSatisfy(
      (ups: number[]) => ups.every((y) => y > 3),
    );

    open.current = true;
    await renderer.advanceFrames(1, 0.1);

    expect(sizesIn(smoke).every((size) => size === 0)).toBe(true);
  });

  it("draws nothing with no fires lit", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <ChimneySmoke buildings={[{ ...building, smoking: [] }]} darkness={0} openingOf={shut} />,
    );

    expect(renderer.scene.children).toEqual([]);
  });
});
