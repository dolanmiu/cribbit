import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";

import { sceneLevels } from "../../sceneLevels";
import { usePrefersReducedMotion } from "../../usePrefersReducedMotion";
import { paintSea, type SeaClock } from "./seaShader";

/** Far past any edge of the screen, wherever the camera pans. */
const across = 400;

/**
 * The sea round the island, in the colour of the hour. It's unlit, so that
 * colour is the hour's own and not the light's tint on it. The inked picture
 * finds it by its height to lay the island's reflection on it.
 */
export const Sea = ({ color }: { readonly color: string }) => {
  const clock = useRef<SeaClock>({ value: 0 });
  const still = usePrefersReducedMotion();
  const paint = useMemo(() => paintSea(clock.current), []);

  useFrame(({ clock: { elapsedTime } }) => {
    clock.current.value = still ? 0 : elapsedTime;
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
