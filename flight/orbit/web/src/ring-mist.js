// Mist on the open Ring's water at its dawn, as GLSL, after RING_LIGHT (ring-light.js). It is a picture of a thing the core
// knows nothing of: the air itself, and how thick it is, is the core's table alone. MIT.

export const MIST = /* glsl */ `
  // For life: it gathers in the last of the night, lies in banks a few metres deep, takes the first of the
  // Sun and is gone by the middle of the morning, so that a belt of it goes round the wheel ahead of every dawn. How far on
  // that is at a place, 0 to 1 (the floor turns spinward, so the Sun comes up antispinward); how thick the banks lie at
  // (s, c) h m over the water; and what it sends to an eye that way, vis how much of the Sun is on it.
  float mistHour(vec3 up, vec3 spin) {
    float x = dot(up, uSun), y = -dot(spin, uSun), l = max(length(vec2(x, y)), 1e-3), dawn = x / l;
    return y > 0.0 ? smoothstep(-0.85, -0.12, dawn) * (1.0 - smoothstep(0.12, 0.62, dawn)) : 0.0;
  }
  // foot: how many metres of the water a pixel takes in: what is finer than that is left at its mean
  float mistBank(vec2 sc, float h, float foot) {
    vec2 q = vec2(sc.x + uTime * 0.45, sc.y - uTime * 0.2);
    q += 110.0 * (vec2(vnoise(q * 0.0061 + 7.0), vnoise(q * 0.0061 + 19.0)) - 0.5);                // drawn out and folded, as something that drifts is
    q *= vec2(0.42, 1.0);                                                                          // and lying along the way the air goes
    float m = 0.5 * mix(vnoise(q * 0.012 + 3.0), 0.5, smoothstep(20.0, 60.0, foot)) + 0.3 * mix(vnoise(q * 0.031 + vec2(h * 0.07, 0.0)), 0.5, smoothstep(8.0, 25.0, foot))
      + 0.2 * mix(vnoise(q * 0.083 + vec2(0.0, h * 0.13)), 0.5, smoothstep(3.0, 9.0, foot));
    float d = smoothstep(0.26, 0.86, m);
    return 0.75 * d * exp(-h * mix(0.8, 0.28, d));
  }
  vec3 mistLight(vec3 v, vec3 up, float vis) {
    float ahead = max(dot(-v, uSun), 0.0);
    return uSunLight * vis * (0.16 + 0.12 * ahead + 0.5 * ahead * ahead * ahead * ahead * ahead * ahead) + uLamp * 1.6 + uEarthLight * 0.5;
  }
`;
