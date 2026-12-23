// The clouds, as GLSL that earth.js's shader takes in: two layers over the globe, low cloud and high, laid where the
// weather's map says (earth-weather.js) and given their billows and fibres from the noise blocks. Each is met where
// the eye's ray crosses its height, so the high slides over the low as the eye moves, and the tops of tall storms
// stand up. They are lit by the Sun through the air above them and by the sky: a billow is bright on the side toward
// the Sun and grey on the side away, thin edges glow when the Sun is behind them, and both layers throw their
// shadows on whatever lies under. MIT.

import { LAYERS } from './earth-weather.js';

export const CLOUD_GLSL = /* glsl */ `
  uniform sampler2D uWeather;   // low cloud's share and kind, high cloud's share, storms
  uniform float uWeatherTexel;  // m a texel at the equator
  const float LOW_AT = ${LAYERS.low.toFixed(1)};
  const float HIGH_AT = ${LAYERS.high.toFixed(1)};

  vec2 mapUV(vec3 e) { return vec2(atan(e.y, e.x) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(e.z, -1.0, 1.0)) / PI); }
  vec4 weatherAt(vec3 e, float foot) { return textureLod(uWeather, mapUV(e), log2(max(foot / uWeatherTexel, 1.0))); }

  float grainLod(float foot, float size) { return log2(max(foot * uGrainN / size, 1.0)); }

  // How thick low cloud is at q, 0 none to 1: puffs a few kilometres across in clumps, or a sheet in cells tens of
  // kilometres wide with clear lanes between, by the map's kind, where the noise stands over the share left clear.
  float lowAt(vec3 q, vec4 w, float foot) {
    if (w.r < 0.01) return 0.0;
    vec4 a = textureLod(uGrain, q / 118000.0 + 0.13, grainLod(foot, 118000.0));
    vec4 b = textureLod(uGrain, TURN * q / 17500.0 + 0.07 * a.g, grainLod(foot, 17500.0));
    float puffs = 0.34 * a.r + 0.24 * a.b + 0.42 * b.b, sheet = puffs;
    if (w.g > 0.05) {
      vec4 c = textureLod(uGrain, q / 330000.0 + 0.41 + 0.05 * (a.rgb - 0.5), grainLod(foot, 330000.0));
      sheet = 0.55 * c.b + 0.2 * a.b + 0.25 * b.r;
    }
    float n = clamp((mix(puffs, sheet, w.g) - 0.5) * 1.75 + 0.5, 0.0, 1.0), t = 1.0 - w.r;
    return smoothstep(t - 0.03, t + mix(0.42, 0.5, w.g), n + 0.05 * w.r);
  }
  // And high cloud: fibres drawn out along the parallels, and over storms a white shield with a broken edge.
  float highAt(vec3 q, vec4 w, float foot) {
    if (w.b < 0.02) return 0.0;
    vec4 a = textureLod(uGrain, q * vec3(1.0, 1.0, 2.6) / 520000.0 + 0.6, grainLod(foot, 260000.0));
    vec4 b = textureLod(uGrain, (q + 21000.0 * (a.rgb - 0.5)) * vec3(1.0, 1.0, 3.4) / 88000.0, grainLod(foot, 33000.0));
    float n = clamp((0.5 * a.r + 0.5 * b.r - 0.5) * 1.6 + 0.5, 0.0, 1.0), t = 1.0 - w.b;
    float wisps = smoothstep(t - 0.1, t + 0.75, n) * 0.72;
    float tower = w.a > 0.02 ? smoothstep(1.0 - w.a - 0.05, 1.0 - w.a + 0.3, clamp((0.5 * a.b + 0.5 * b.b - 0.5) * 1.7 + 0.5, 0.0, 1.0)) : 0.0;
    return max(wisps, tower);
  }

  // The distance along the ray to the shell at height h, or -1: from o (b = o.d, the eye alt over the sphere).
  float shellAt(float b, float h) {
    float c = (uAlt - h) * (2.0 * RE + uAlt + h), disc = b * b - c;
    if (disc < 0.0) return -1.0;
    float s = sqrt(disc);
    return c > 0.0 ? (b < 0.0 ? c / (-b + s) : -1.0) : -b + s;
  }

  // A cloud's light: d how thick it is here, sunward how thick a step toward the Sun; mus the Sun's height there; nu
  // the ray's angle from the Sun; h its height. For sunlight of 1.
  vec3 cloudLight(float d, float sunward, float mus, float nu, float h, vec3 sun, vec3 sky) {
    float side = clamp(0.62 + 1.25 * (d - sunward), 0.12, 1.15);
    float body = mix(0.55, 1.0, smoothstep(0.0, 0.55, d));
    // the sides of a billow face a low Sun that the ground under it only grazes
    float falls = max(0.0, 0.78 * mus + 0.22 * smoothstep(-0.02, 0.2, mus)) + 0.05 * smoothstep(-0.05, 0.05, mus);
    float through = (1.0 - d) * 0.9 * airPhaseM(nu) * smoothstep(-0.05, 0.03, mus);   // the silver lining
    return sun * (0.92 / PI * side * body * falls + through) + sky * (0.86 / PI) * mix(0.7, 1.0, body);
  }

  // Both layers over what is behind them. o, d: the ray in three.js's axes; tEnd: how far it goes before the ground, or
  // -1 for the sky; light, through: the air's whole light along it and what it lets by. c is what is behind, seen
  // through all the air; what comes back is the same with the clouds over it; hidden: how much they hide.
  vec3 cloudsOver(vec3 c, vec3 o, vec3 d, float b, float tEnd, float nu, vec3 light, vec3 through, out float hidden) {
    hidden = 0.0;
    float below = uAlt < LOW_AT ? 1.0 : 0.0;
    vec3 sunE = uToEcef * uSun;
    for (int k = 0; k < 2; k++) {
      // the farther layer first: from above the low one, from below the high
      bool isLow = (k == 0) == (uAlt > HIGH_AT || (uAlt > LOW_AT && b < 0.0));
      float h = isLow ? LOW_AT : HIGH_AT, t = shellAt(b, h);
      if (t <= 0.0 || (tEnd > 0.0 && t > tEnd)) continue;
      vec3 p = o + d * t, n = normalize(p), e = uToEcef * n;
      float cosv = abs(dot(n, d)), foot = t * uPixelAngle / sqrt(max(cosv, 0.02));
      vec4 w = weatherAt(e, foot);
      if (isLow ? w.r < 0.01 : w.b < 0.02) continue;
      vec3 q = e * RE, toward = sunE - e * dot(sunE, e);
      float reach = max(isLow ? 1500.0 : 9000.0, foot * 1.5), mus = dot(n, uSun);
      vec3 q2 = q + normalize(toward + 1e-5) * reach;
      float thick = isLow ? lowAt(q, w, foot) : highAt(q, w, foot);
      if (thick <= 0.002) continue;
      #if CLOUD_SHADOWS
        float sunward = isLow ? lowAt(q2, w, foot) : highAt(q2, w, foot);
      #else
        float sunward = thick * 0.8;
      #endif
      vec3 sun = airSun(h, mus);
      // the high cloud's shadow on the low
      #if CLOUD_SHADOWS
        if (isLow && mus > 0.02) {
          vec3 es = normalize(e + sunE * ((HIGH_AT - LOW_AT) / RE) / max(mus, 0.12));
          vec4 ws = weatherAt(es, foot);
          sun *= 1.0 - 0.6 * highAt(es * RE, ws, foot);
        }
      #endif
      vec3 lit = uSunE * cloudLight(thick, sunward, mus, nu, h, sun, airSky(mus));
      float alpha = isLow ? 1.0 - exp(-5.5 * thick) : 1.0 - exp(-(2.2 + 4.0 * w.a) * thick);
      // the air before the cloud: its share of the whole ray's light, by what each lets through
      float up = dot(-d, n);
      vec3 Tc = uAlt > h ? (uAlt > AIR_TOP ? airT(h, up) : clamp(airT(h, up) / max(airT(uAlt, -b / (RE + uAlt)), vec3(1e-3)), 0.0, 1.0)) : clamp(airT(uAlt, b / (RE + uAlt)) / max(airT(h, -up), vec3(1e-3)), 0.0, 1.0);
      vec3 before = light * clamp((1.0 - Tc) / max(1.0 - through, vec3(1e-3)), 0.0, 1.0);
      float fade = smoothstep(0.004, 0.03, cosv);   // edge on, a layer has no depth here: let it go
      alpha *= fade;
      c = mix(c, lit * Tc + before, alpha);
      hidden = hidden + (1.0 - hidden) * alpha;
    }
    return c;
  }

  // How much of the Sun the clouds let down to the ground at e.
  float cloudShade(vec3 e, vec3 sunE, float mus, float foot) {
    float k = 1.0 / max(mus, 0.1);
    vec3 el = normalize(e + sunE * (LOW_AT / RE) * k), eh = normalize(e + sunE * (HIGH_AT / RE) * k);
    vec4 wl = weatherAt(el, foot), wh = weatherAt(eh, foot);
    float a = lowAt(el * RE, wl, foot * 1.4), b = highAt(eh * RE, wh, foot * 2.0);
    return (1.0 - 0.8 * (1.0 - exp(-4.0 * a))) * (1.0 - 0.6 * b);
  }
`;
