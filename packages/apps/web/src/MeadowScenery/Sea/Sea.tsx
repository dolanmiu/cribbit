import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { DataTexture, LinearFilter, RedFormat } from "three";

import type { Town } from "@punktown/crib/ground";

import { sceneLevels } from "../../sceneLevels";
import { usePrefersReducedMotion } from "../../usePrefersReducedMotion";
import { paintSea, type SeaClock, type SeaShore } from "./seaShader";
import { shoreField, shoreFieldSize } from "./shoreField";

/** Far past any edge of the screen, wherever the camera pans. */
const across = 400;

const createShore = (): SeaShore => {
  const { width, height } = shoreFieldSize;
  const texture = new DataTexture(
    new Uint8Array(width * height).fill(255),
    width,
    height,
    RedFormat,
  );

  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  // One byte a place, so rows aren't padded out to fours.
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;

  return { value: texture };
};

type SeaProps = {
  readonly color: string;
  /** What's been built, whose shores and piles the sea laps at. */
  readonly town: Town;
};

/**
 * The sea, in the colour of the hour, as far as anyone can see. It's unlit, so
 * that colour is the hour's own and not the light's tint on it. The inked
 * picture finds it by its height to lay the town's reflection on it.
 */
export const Sea = ({ color, town }: SeaProps) => {
  const [clock] = useState<SeaClock>(() => ({ value: 0 }));
  const [shore] = useState(createShore);
  const still = usePrefersReducedMotion();
  const paint = useMemo(() => paintSea(clock, shore), [clock, shore]);

  useEffect(() => {
    const { value: texture } = shore;

    (texture.image.data as Uint8Array).set(shoreField(town));
    texture.needsUpdate = true;
  }, [shore, town]);
  useEffect(() => () => shore.value.dispose(), [shore]);

  useFrame(({ clock: { elapsedTime } }) => {
    clock.value = still ? 0 : elapsedTime;
  });

  return (
    <mesh name="surround" position={[0, sceneLevels.sea, 0]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[across, across]} />
      <meshBasicMaterial
        color={color}
        customProgramCacheKey={() => "sea"}
        onBeforeCompile={paint}
      />
    </mesh>
  );
};
