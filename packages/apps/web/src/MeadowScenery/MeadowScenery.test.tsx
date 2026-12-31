import ReactThreeTestRenderer from "@react-three/test-renderer";
import { Color, type DirectionalLight, Fog, type Scene } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { emptyTown } from "@punktown/crib/ground";

import { solarpunk } from "../punk/solarpunk";
import { named } from "../sceneQueries.test-utils";
import { MeadowScenery } from "./MeadowScenery";

afterEach(() => {
  vi.useRealTimers();
});

describe("MeadowScenery", () => {
  it("is open sea before anybody has built anything", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <MeadowScenery timeZone={null} town={emptyTown} />,
    );

    expect(renderer.scene.findAll(named("surround"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("tree"))).toEqual([]);
  });

  it("lights the meadow for the time of day where its owner is", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.UTC(2026, 11, 10, 13, 0));

    const sunlightIn = async (timeZone: string): Promise<number> => {
      const renderer = await ReactThreeTestRenderer.create(
        <MeadowScenery timeZone={timeZone} town={emptyTown} />,
      );

      return (renderer.scene.find(named("sunlight")).instance as DirectionalLight).intensity;
    };

    expect(await sunlightIn("Europe/London")).toBe(solarpunk.day.sunIntensity);
    expect(await sunlightIn("Asia/Tokyo")).toBe(0.8);
  });

  it("gives the whole scene its sky and haze, so the sea fades out before it ends", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <MeadowScenery timeZone={null} town={emptyTown} />,
    );
    const scene = renderer.scene.instance as unknown as Scene;

    await renderer.advanceFrames(1, 1 / 60);

    expect(scene.background).toBeInstanceOf(Color);
    expect(scene.fog).toBeInstanceOf(Fog);
    expect((scene.fog as Fog).far).toBeLessThan(200);
    expect(renderer.scene.findAll(named("sky"))).toHaveLength(1);
  });
});
