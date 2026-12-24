import type { DataTexture, WebGLProgramParametersWithUniforms } from "three";

import { shoreArea, shoreReach } from "./shoreField";

const decimal = (value: number): string => value.toFixed(3);

/**
 * What lies on the water: pale shallows against any shore, a rim of foam, and
 * one ripple spreading from it. How far each place is from the shore is looked
 * up from the shore field, so they follow whatever land people have raised.
 */
const helpers = /* glsl */ `
uniform float seaSeconds;
uniform sampler2D shoreField;
varying vec2 vSeaAt;

float toShore(vec2 at) {
  vec2 size = vec2(textureSize(shoreField, 0));
  vec2 along = (at - vec2(${decimal(shoreArea.minX)}, ${decimal(shoreArea.minZ)}))
    / vec2(${decimal(shoreArea.maxX - shoreArea.minX)}, ${decimal(shoreArea.maxZ - shoreArea.minZ)});
  return texture2D(shoreField, (along * (size - 1.0) + 0.5) / size).r * ${decimal(shoreReach)};
}

float swell(vec2 at, float speed) {
  return sin(at.x * 0.9 + seaSeconds * speed) * 0.5
    + sin(at.y * 1.3 - seaSeconds * speed * 0.8 + 1.7) * 0.35
    + sin((at.x + at.y) * 2.1 + seaSeconds * speed * 1.4) * 0.15;
}

vec3 seaColour(vec3 water, vec2 at) {
  float away = toShore(at);
  float edge = max(fwidth(at.x) + fwidth(at.y), 0.001);
  float lap = swell(at, 0.5);
  // Open water has no shore to lap at, so everything has died away by the field's reach.
  float inReach = 1.0 - smoothstep(${decimal(shoreReach * 0.7)}, ${decimal(shoreReach * 0.98)}, away);
  float glow = exp(-away * 2.2) * inReach;
  vec3 colour = mix(water, vec3(0.83, 0.82, 0.68), glow * 0.36);
  float foam = 1.0 - smoothstep(-edge, edge, away - 0.24 - lap * 0.09);
  colour = mix(colour, vec3(0.9, 0.95, 0.92), foam * 0.3);
  float ringAt = 0.95 + swell(at + 5.0, 0.35) * 0.26;
  float ringWide = 0.07 + 0.05 * swell(at * 1.7, 0.2);
  float ring = 1.0 - smoothstep(-edge, edge, abs(away - ringAt) - ringWide);
  return mix(colour, vec3(0.8, 0.92, 0.9), ring * 0.2 * inReach);
}
`;

/** The clock the sea moves by. Its value is set as time passes, without drawing React again. */
export type SeaClock = { value: number };

/** The shore field the sea looks its distances up in. */
export type SeaShore = { value: DataTexture };

/** Lays the shallows, foam and ripple over a plain material's colour. */
export const paintSea =
  (clock: SeaClock, shore: SeaShore) => (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.seaSeconds = clock;
    shader.uniforms.shoreField = shore;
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
