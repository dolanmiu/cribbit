import type { WebGLProgramParametersWithUniforms } from "three";

import { meadowGround, quay } from "@cribbit/crib/ground";

/** Half the quay's size at the waterline, and how round its corners are there. */
const shore = {
  x: meadowGround.width / 2 + quay.width + 0.16,
  z: meadowGround.depth / 2 + quay.width + 0.16,
  corner: quay.corner + 0.16,
};

/**
 * What lies on the water: pale shallows against the quay, a rim of foam, and
 * one ripple spreading from it. The distance to the quay is worked out rather
 * than drawn, so each follows it all the way round.
 */
const helpers = /* glsl */ `
uniform float seaSeconds;
varying vec2 vSeaAt;

float toShore(vec2 at) {
  vec2 past = abs(at) - vec2(${shore.x.toFixed(3)}, ${shore.z.toFixed(3)}) + ${shore.corner.toFixed(3)};
  return length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - ${shore.corner.toFixed(3)};
}

float swell(vec2 at, float speed) {
  return sin(at.x * 0.9 + seaSeconds * speed) * 0.5
    + sin(at.y * 1.3 - seaSeconds * speed * 0.8 + 1.7) * 0.35
    + sin((at.x + at.y) * 2.1 + seaSeconds * speed * 1.4) * 0.15;
}

vec3 seaColour(vec3 water, vec2 at) {
  float away = toShore(at);
  float edge = max(fwidth(away), 0.001);
  float lap = swell(at, 0.5);
  float glow = exp(-max(away, 0.0) * 2.6);
  vec3 colour = mix(water, vec3(0.83, 0.82, 0.68), glow * 0.3);
  float foam = 1.0 - smoothstep(-edge, edge, away - 0.3 - lap * 0.1);
  colour = mix(colour, vec3(0.9, 0.95, 0.92), foam * 0.24);
  float ringAt = 1.05 + swell(at + 5.0, 0.35) * 0.3;
  float ringWide = 0.075 + 0.05 * swell(at * 1.7, 0.2);
  float ring = 1.0 - smoothstep(-edge, edge, abs(away - ringAt) - ringWide);
  return mix(colour, vec3(0.8, 0.92, 0.9), ring * 0.2);
}
`;

/** The clock the sea moves by. Its value is set as time passes, without drawing React again. */
export type SeaClock = { value: number };

/** Lays the shallows, foam and ripple over a plain material's colour. */
export const paintSea = (clock: SeaClock) => (shader: WebGLProgramParametersWithUniforms) => {
  shader.uniforms.seaSeconds = clock;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vSeaAt;")
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvSeaAt = (modelMatrix * vec4(position, 1.0)).xz;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${helpers}`)
    .replace(
      "#include <color_fragment>",
      "#include <color_fragment>\ndiffuseColor.rgb = seaColour(diffuseColor.rgb, vSeaAt);",
    );
};
