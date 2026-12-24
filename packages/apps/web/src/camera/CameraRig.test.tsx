import { useThree } from "@react-three/fiber";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { Camera } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CameraRig } from "./CameraRig";
import { eyeOf, homeOrbit, type Orbit } from "./orbit";
import type { CameraWishes } from "./useOrbitCamera";

const screen = { width: 1440, height: 900 };

const opened = async () => {
  const wishes: { current: CameraWishes } = {
    current: { goal: homeOrbit, held: new Set(), gliding: false, opening: true },
  };
  const seen: { camera: Camera | null } = { camera: null };
  const Watch = () => {
    seen.camera = useThree(({ camera }) => camera);

    return null;
  };
  const renderer = await ReactThreeTestRenderer.create(
    <>
      <Watch />
      <CameraRig wishes={wishes} />
    </>,
    screen,
  );
  const advance = (frames: number) => renderer.advanceFrames(frames, 1 / 60);

  await advance(1);

  return { wishes, advance, eye: () => seen.camera?.position.toArray() ?? [] };
};

const expectAt = (eye: readonly number[], orbit: Orbit): void => {
  eyeOf(orbit).forEach((value, axis) => expect(eye[axis]).toBeCloseTo(value, 1));
};

const preferLessMotion = () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CameraRig", () => {
  it("opens on the household", async () => {
    const { eye } = await opened();

    expectAt(eye(), homeOrbit);
  });

  it("follows where it's asked to go a little behind, and settles there", async () => {
    const { wishes, advance, eye } = await opened();
    const goal = { ...homeOrbit, away: 50 };

    wishes.current.goal = goal;
    await advance(1);

    expect(eye()[1]).toBeGreaterThan(eyeOf(homeOrbit)[1]);
    expect(eye()[1]).toBeLessThan(eyeOf(goal)[1] - 1);

    await advance(90);
    expectAt(eye(), goal);
  });

  it("goes straight there for someone who asked for less motion", async () => {
    preferLessMotion();

    const { wishes, advance, eye } = await opened();
    const goal = { ...homeOrbit, away: 50 };

    wishes.current.goal = goal;
    await advance(1);

    expectAt(eye(), goal);
  });

  it("keeps moving for as long as a key is held", async () => {
    const { wishes, advance } = await opened();

    wishes.current.held.add("w");
    await advance(5);

    const { z } = wishes.current.goal;

    expect(z).toBeLessThan(homeOrbit.z);

    await advance(5);
    expect(wishes.current.goal.z).toBeLessThan(z);

    wishes.current.held.clear();

    const stopped = wishes.current.goal;

    await advance(5);
    expect(wishes.current.goal).toEqual(stopped);
  });
});
