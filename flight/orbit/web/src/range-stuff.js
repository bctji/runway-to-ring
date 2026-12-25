// Where on the Range woods stand and what kind, by height, slope, shelter and chance: worked out once for all of it (range-relief.js). uGrain is the
// globe's block of noise (earth-noise.js). MIT.

export const STUFF = /* glsl */ `
  uniform highp sampler3D uGrain;
  const float TREES = 1720.0;    // m: about where the woods end
  const float SNOWS = 1960.0;    // m: and where the snow begins
  // How thick the woods stand, 0 to 1. slope: the ground's, by thirty-two metres; sunk: whether a gully runs there, down which the snow comes every winter, or a rib.
  float woods(vec2 p, float h, vec2 slope, float sunk) {
    vec4 a = textureLod(uGrain, vec3(p / 2300.0, 0.37), 0.0), b = textureLod(uGrain, vec3(p / 610.0, 0.71), 0.0), c = textureLod(uGrain, vec3(p / 137.0, 0.19), 0.0);
    float s = length(slope), south = clamp(-slope.y / (s + 0.05), -1.0, 1.0) * min(1.0, 2.0 * s);
    float line = TREES + 190.0 * (a.r - 0.5) * 2.0 + 90.0 * (b.g - 0.5) * 2.0 - 90.0 * south - 130.0 * sunk;
    float up = 1.0 - smoothstep(line - 190.0, line + 60.0, h + 90.0 * (c.r - 0.5)), steep = 1.0 - smoothstep(1.02, 1.36, s + 0.35 * (b.r - 0.5));
    float flat_ = 1.0 - smoothstep(0.03, 0.16, s), low = 1.0 - smoothstep(480.0, 1500.0, h);
    float glade = smoothstep(0.28, 0.58, 0.45 * a.g + 0.36 * b.b + 0.30 * c.g + (0.06 + 0.32 * low) * min(1.0, 3.0 * s) - 0.27 * flat_ - (0.24 - 0.10 * low) * sunk - 0.02);   // thick low down, higher up only where it is sheltered
    return up * steep * glade;
  }
  // Which of the trees are larches, gone gold for the autumn.
  float larches(vec2 p, float h) { return smoothstep(0.52, 0.72, textureLod(uGrain, vec3(p / 900.0, 0.13), 0.0).g + 0.16 * smoothstep(900.0, 1700.0, h) - 0.05); }
`;
