import { useFrame } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { Fog } from "three";

import { meadowGround } from "@cribbit/crib/ground";

import { Sea } from "../Sea/Sea";
import { Sky } from "../Sky/Sky";
import { daylightIn } from "./lightOfDay";

/** Light changes slowly enough that looking again each minute never shows a step. */
const lookAgainEveryMs = 60_000;

/** Far enough either side of the sun's line to take in the whole island, corner to corner. */
const shadowReach = Math.hypot(meadowGround.width, meadowGround.depth) / 2 + 1;

/** The haze starts this far past the island and hides everything this much further on, where the sea ends. */
const haze = { from: 22, over: 100 };

type DaylightProps = {
  /** The crib owner's time zone, or `null` for this computer's own. */
  timeZone: string | null;
};

/**
 * The sky and the light over the meadow, and the sea round the island,
 * following the real day where the crib's owner is: it's their morning,
 * evening or night for every player. The sun stays where it always stands, so
 * shadows keep still and only colour and light move with the hours. The sky
 * and haze belong to the whole scene, so this can't go inside a group.
 */
export const Daylight = ({ timeZone }: DaylightProps) => {
  const [nowMs, setNowMs] = useState(Date.now);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), lookAgainEveryMs);

    return () => window.clearInterval(timer);
  }, []);

  // The haze keeps its distance from the island, so drawing back never fogs it.
  useFrame(({ camera, scene }) => {
    if (scene.fog instanceof Fog) {
      scene.fog.near = camera.position.length() + haze.from;
      scene.fog.far = scene.fog.near + haze.over;
    }
  });

  const light = daylightIn(timeZone, nowMs);

  return (
    <>
      <color args={[light.sky]} attach="background" />
      <fog args={[light.sky, haze.from, haze.over]} attach="fog" />
      <ambientLight color={light.ambient} intensity={light.ambientIntensity} name="fill light" />
      <directionalLight
        castShadow
        color={light.sun}
        intensity={light.sunIntensity}
        name="sunlight"
        position={[-6, 14, 9]}
        shadow-camera-bottom={-shadowReach}
        shadow-camera-far={45}
        shadow-camera-left={-shadowReach}
        shadow-camera-near={-15}
        shadow-camera-right={shadowReach}
        shadow-camera-top={shadowReach}
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={0.04}
      />
      <Sky color={light.sky} />
      <Sea color={light.surround} />
    </>
  );
};
