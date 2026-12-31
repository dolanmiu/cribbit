import { useFrame } from "@react-three/fiber";
import { Fog } from "three";

import { meadowLot, type Town } from "@punktown/crib/ground";

import { sunStands } from "../../sunStands";
import { Sea } from "../Sea/Sea";
import { Sky } from "../Sky/Sky";
import { useDaylight } from "./useDaylight";

/** Far enough either side of the sun's line to take in the whole lot, corner to corner. */
const shadowReach = Math.hypot(meadowLot.maxX, meadowLot.maxZ) + 1;

/** The haze starts this far past the town and hides everything this much further on, where the sea ends. */
const haze = { from: 22, over: 100 };

type DaylightProps = {
  /** The crib owner's time zone, or `null` for this computer's own. */
  timeZone: string | null;
  /** What's been built, whose shores the sea laps at. */
  town: Town;
};

/**
 * The sky and the light over the meadow, and the sea,
 * following the real day where the crib's owner is: it's their morning,
 * evening or night for every player. The sun stays where it always stands, so
 * shadows keep still and only colour and light move with the hours. The sky
 * and haze belong to the whole scene, so this can't go inside a group.
 */
export const Daylight = ({ timeZone, town }: DaylightProps) => {
  const light = useDaylight(timeZone);

  // The haze keeps its distance from the town, so drawing back never fogs it.
  useFrame(({ camera, scene }) => {
    if (scene.fog instanceof Fog) {
      scene.fog.near = camera.position.length() + haze.from;
      scene.fog.far = scene.fog.near + haze.over;
    }
  });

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
        position={sunStands}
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
      <Sea color={light.surround} town={town} />
    </>
  );
};
