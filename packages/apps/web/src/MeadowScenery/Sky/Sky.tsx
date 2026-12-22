import { useMemo } from "react";
import { BackSide, Color } from "three";

import { skyFragmentShader, skyVertexShader } from "./skyShader";

/** Past where the haze has hidden the sea, and short of the furthest the camera sees. */
const reach = 330;

/**
 * The sky over the sea, which you see by tilting the view down to the quay. It
 * leaves no mark on the depths, so the inked picture takes it for open air and
 * draws no line round it.
 */
export const Sky = ({ color }: { readonly color: string }) => {
  const uniforms = useMemo(() => ({ horizon: { value: new Color() } }), []);

  uniforms.horizon.value.set(color);

  return (
    <mesh frustumCulled={false} name="sky" renderOrder={-1}>
      <sphereGeometry args={[reach, 32, 16]} />
      <shaderMaterial
        depthWrite={false}
        fragmentShader={skyFragmentShader}
        side={BackSide}
        uniforms={uniforms}
        vertexShader={skyVertexShader}
      />
    </mesh>
  );
};
