/** Hands each part of the sky the way it lies from the middle of the meadow. */
export const skyVertexShader = /* glsl */ `
varying vec3 vToward;

void main() {
  vToward = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/**
 * The hour's colour at the horizon, where the sea's haze meets it, paling as it
 * climbs, with faint banks of cloud across it.
 */
export const skyFragmentShader = /* glsl */ `
uniform vec3 horizon;
varying vec3 vToward;

float skyHash(vec2 at) {
  return fract(sin(dot(at, vec2(41.3, 289.1))) * 43758.5453);
}

float skyNoise(vec2 at) {
  vec2 cell = floor(at);
  vec2 within = fract(at);
  vec2 ease = within * within * (3.0 - 2.0 * within);
  return mix(
    mix(skyHash(cell), skyHash(cell + vec2(1.0, 0.0)), ease.x),
    mix(skyHash(cell + vec2(0.0, 1.0)), skyHash(cell + 1.0), ease.x),
    ease.y
  );
}

void main() {
  vec3 toward = normalize(vToward);
  float up = max(toward.y, 0.0);
  // The clouds lie on a flat layer overhead, so they crowd together towards the horizon.
  vec2 at = toward.xz / (up + 0.14) * 1.6;
  float cloud = skyNoise(at) * 0.55 + skyNoise(at * 2.3 + 7.0) * 0.3 + skyNoise(at * 5.1 + 3.0) * 0.15;
  float bank = smoothstep(0.42, 0.78, cloud) * smoothstep(0.0, 0.1, up);
  vec3 colour = mix(horizon, vec3(1.0), smoothstep(0.0, 0.5, up) * 0.16 + bank * 0.16);
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;
