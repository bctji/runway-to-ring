// An attached, growing sheet of water over a swept delta. Evaluated at
// positions in the airframe, once down each eye's own ray. Part of Mist's
// one volume pass. The four input channels are identical for both eyes. MIT.

import { ROLL13 } from './fx-load13.js';

export const CLOUD13 = /* glsl */ `
  uniform vec4 uLoad13;  // cloud, stream, time in turns, share of the volume

  // A curled sheet rolls inward from the edge, with a denser line at its
  // centre. The two turns have opposite handedness in the craft. Streaks
  // travel aft coherently, with a finer layer carried across them by roll-up.
  // Returns extinction per metre and a lighting weight at that point.
  vec2 water13(vec3 q) {
    float edge = spanAt(q.x), z = abs(q.z);
    if (z > edge + 0.88 || z < 1.48) return vec2(0.0);
    float f = clamp((8.6 - q.x) / (8.6 - (${ROLL13[0].toFixed(2)})), 0.0, 1.0);
    float side = q.z < 0.0 ? -1.0 : 1.0;
    float fade = smoothstep(1.48, 2.08, z) * (1.0 - smoothstep(6.3, 8.6, q.x))
      * smoothstep(-15.55, -14.55, q.x);
    float y0 = mix(0.13, ${ROLL13[1].toFixed(2)}, f);
    float z0 = edge - (9.0 - ${ROLL13[2].toFixed(2)}) * max(0.0, (edge - 2.15) / 6.85);
    float size = 0.35 + 0.59 * f;
    vec2 e = (vec2(z, q.y) - vec2(z0, y0)) / size;
    float drift = uLoad13.z;
    float turn = 0.47 * q.x + 43.982297 * drift + 0.55 * side;
    vec2 spin = vec2(cos(turn), sin(turn));
    vec2 curl = vec2(dot(e, spin), dot(e, vec2(-spin.y, spin.x)));
    vec2 n = grain(vec3(q.x * 0.012 + 15.0 * drift, q.z * 0.136 + 0.018 * curl.y, q.y * 0.142 + 0.025 * curl.x));
    vec2 fine = grain(vec3(q.x * 0.036 + 27.0 * drift, curl * 0.076 + side * 0.15));
    float mixN = n.x * 0.67 + fine.x * 0.24 + fine.y * 0.09;
    float whorl = length(e) - 0.52 * (fine.x - 0.5) - 0.23 * (n.y - 0.5);
    float spiral = 0.5 + 0.5 * curl.y / (length(e) + 0.18);
    float limb = exp(-sq((whorl - 0.86 + 0.42 * spiral) * 3.2));
    float wisps = smoothstep(0.34, 0.69, mixN + 0.23 * (spiral - 0.5));
    float line = exp(-sq(whorl * 3.2)) * (0.68 + 0.6 * fine.x);
    // The wide part skims the surface. Its lumpy upper edge is welled up
    // round the line, thin enough in the troughs to see the elevons again.
    float h = q.y + 0.47;
    float crown = 0.44 + 0.62 * f + 0.58 * limb + 1.78 * (mixN - 0.45);
    float film = smoothstep(-0.36, 0.22, h)
      * (1.0 - smoothstep(crown - 0.32, crown + 0.39, h))
      * smoothstep(-0.42, 0.66, edge - z + 0.40 * (n.x - 0.5))
      * smoothstep(-15.25, -10.2, q.x) * (0.04 + 0.96 * wisps);
    // A narrow roll over the swept carbon strip separates into wisps
    // around the clipped tip. Carry the streaks along the sweep, so a
    // standing white band never hides the navigation light or paint.
    float rim = 0.0;
    float across = edge - z;
    if (abs(across) < 1.05 && h < 1.45) {
      vec2 eddy = grain(vec3(q.x * 0.023 + 19.0 * drift, across * 0.18 + 0.15 * side, h * 0.27));
      float shoulder = 0.15 + 0.58 * eddy.x + 0.26 * (fine.y - 0.5);
      float sweep = across - 0.11 + 0.62 * (eddy.y - 0.5);
      float ribbon = exp(-sq(sweep * 3.1) - sq((h - shoulder) * 3.7));
      float lift = smoothstep(0.30, 0.67, eddy.x * 0.65 + n.y * 0.35);
      rim = ribbon * (0.20 + 1.55 * lift) * (1.0 - smoothstep(0.64, 0.88, abs(across)));
    }
    float cloud = uLoad13.x * (0.80 * film + 1.38 * limb * wisps + rim);
    float core = uLoad13.y * (1.08 * line + 0.61 * exp(-sq(whorl)) * wisps);
    float amount = fade * (cloud + core) * smoothstep(-1.01, -0.56, q.y)
      * (1.0 - smoothstep(2.39, 2.98, q.y));
    float wrap = dot(e, vec2(side * uSun.z, uSun.y)) / (length(e) + 0.21);
    float shade = 0.52 + 0.40 * smoothstep(0.0, 1.8, h) + 0.30 * wrap
      + 0.20 * line + 0.17 * limb + 0.39 * (mixN - 0.5) + 0.17 * rim;
    return vec2(amount, shade);
  }

  vec4 cloud13(vec3 o, vec3 d, vec3 inv, float stop) {
    vec2 slab = through(o, inv, vec3(-15.55, -1.01, -9.91), vec3(8.6, 2.98, 9.91));
    float a = max(uClear, slab.x), b = min(stop, slab.y);
    // Reject rays touching neither wing before taking any noise samples.
    if (b <= a || max(abs(o.z + a * d.z), abs(o.z + b * d.z)) < 1.48) return vec4(0.0);
    float dt = (b - a) / float(CLOUD_STEPS);
    // From the seat, looking along a vortex makes a much longer column
    // than looking across it. Compress that optical depth, retaining a
    // clear edge between white cloud and the metal carrying it.
    float slant = mix(1.0, uClear > 0.5 ? 0.27 : 0.58, d.x * d.x);
    float transmit = 1.0, lit = 0.0;
    for (int i = 0; i < CLOUD_STEPS; i++) {
      vec3 q = o + d * (a + (float(i) + 0.5) * dt);
      vec2 drop = water13(q);
      float alpha = transmit * (1.0 - exp(-drop.x * dt * slant));
      lit += drop.y * alpha;
      transmit -= alpha;
      if (transmit < 0.015) break;
    }
    float hides = 1.0 - transmit;
    float gleam = pow(clamp(0.5 + 0.5 * dot(d, uSun), 0.0, 1.0), 5.0);
    vec3 silver = uSunLight * (1.38 + 1.52 * gleam) * lit;
    silver += uSkyLight * vec3(1.34, 1.47, 1.64) * hides;
    return vec4(silver, hides) * (uClear > 0.5 ? 0.86 : 0.96);
  }
`;
