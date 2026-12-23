import ReactThreeTestRenderer from "@react-three/test-renderer";
import { Color, type DirectionalLight, Fog, type Scene } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { treePositions } from "@cribbit/crib/ground";

import { named } from "../sceneQueries.test-utils";
import { MeadowScenery } from "./MeadowScenery";

afterEach(() => {
  vi.useRealTimers();
});

describe("MeadowScenery", () => {
  it("plants every tree from the layout", async () => {
    const renderer = await ReactThreeTestRenderer.create(<MeadowScenery timeZone={null} />);
    const meadow = renderer.scene.find(named("meadow"));

    expect(meadow.findAll(named("tree"))).toHaveLength(treePositions.length);
  });

  it("lights the meadow for the time of day where its owner is", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.UTC(2026, 11, 10, 13, 0));

    const sunlightIn = async (timeZone: string): Promise<number> => {
      const renderer = await ReactThreeTestRenderer.create(<MeadowScenery timeZone={timeZone} />);

      return (renderer.scene.find(named("sunlight")).instance as DirectionalLight).intensity;
    };

    expect(await sunlightIn("Europe/London")).toBe(1.8);
    expect(await sunlightIn("Asia/Tokyo")).toBe(0.8);
  });

  it("gives the whole scene its sky and haze, so the sea fades out before it ends", async () => {
    const renderer = await ReactThreeTestRenderer.create(<MeadowScenery timeZone={null} />);
    const scene = renderer.scene.instance as unknown as Scene;

    await renderer.advanceFrames(1, 1 / 60);

    expect(scene.background).toBeInstanceOf(Color);
    expect(scene.fog).toBeInstanceOf(Fog);
    expect((scene.fog as Fog).far).toBeLessThan(200);
    expect(renderer.scene.findAll(named("sky"))).toHaveLength(1);
  });
});
