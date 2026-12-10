import { useEffect, useState } from "react";

import { daylightIn } from "./lightOfDay";

/** Light changes slowly enough that looking again each minute never shows a step. */
const lookAgainEveryMs = 60_000;

type DaylightProps = {
  /** The crib owner's time zone, or `null` for this computer's own. */
  timeZone: string | null;
};

/**
 * The sky and the light over the meadow, and the field round the island,
 * following the real day where the crib's owner is: it's their morning,
 * evening or night for every player. The sun stays where it always stands, so
 * shadows keep still and only colour and light move with the hours.
 */
export const Daylight = ({ timeZone }: DaylightProps) => {
  const [nowMs, setNowMs] = useState(Date.now);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), lookAgainEveryMs);

    return () => window.clearInterval(timer);
  }, []);

  const light = daylightIn(timeZone, nowMs);

  return (
    <>
      <color args={[light.sky]} attach="background" />
      <fog args={[light.sky, 30, 65]} attach="fog" />
      <ambientLight color={light.ambient} intensity={light.ambientIntensity} name="fill light" />
      <directionalLight
        castShadow
        color={light.sun}
        intensity={light.sunIntensity}
        name="sunlight"
        position={[-6, 14, 9]}
      />
      {/* Unlit, so the field round the island is the colour of the hour and not the light's tint on it. */}
      <mesh name="surround" position={[0, -1.05, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[100, 100]} />
        <meshBasicMaterial color={light.surround} />
      </mesh>
    </>
  );
};
