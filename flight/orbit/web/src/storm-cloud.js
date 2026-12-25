// storm-cloud.js — the storm's cloud (handoff/STORM.md): the wall, the bands, the grey between them, the canopy over it all and the scraps on the eye's
// floor, as one volume that every pixel's ray is walked through. Where the cloud is, is the core's own shape (orbit_storm.h, oc_storm_shape_out; the same
// sums as storm.cpp's cloud, held to it by a test); its billows are the globe's noise blocks, carried round with the wind. It is walked as the fair-weather
// heaps are (earth-cumulus.js), with the globe's own air and light before it (earth.js, shaderWith): at a share of the picture's size into a texture of
// its own, smoothed there, and laid over the finished picture, so that the sea and the sky under it are hidden by what stands before them. MIT.
//
// Lit by the Sun through the cloud that stands toward it (a few looks that way through the shape without its billows), by the sky from above, the less
// the deeper under the top, and by lightning from within. The craft is drawn before it: what cloud lies between the eye and the craft is put over the
// craft's own pixels by how far off it is (fx-volume.js's depth of the craft alone).

import * as THREE from 'three';
import { cutAlike } from './cut.js';
import { CraftDepth } from './fx-volume.js';
import { PRINT_GLSL } from './earth-sky.js';
import { RE } from './frames.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };

// What a tier walks: steps along a ray, looks toward the Sun at each, the share of the picture's size, the finest billows or not, and how long a stride
// through clear and thin air is against how far off it is (with fewer steps, longer: the walk has to reach the wall from anywhere).
export const TIERS = {
  low: { steps: 24, looks: 1, share: 0.25, fine: 0, reach: 0.2 },
  medium: { steps: 40, looks: 2, share: 1 / 3, fine: 0, reach: 0.15 },
  high: { steps: 64, looks: 3, share: 0.45, fine: 1, reach: 0.12 },
  ultra: { steps: 96, looks: 3, share: 0.6, fine: 1, reach: 0.1 },
};
export const FLASHES = 2;           // lightning's at once
export const THICK = { cloud: 0.012, band: 0.009, deck: 0.0016, canopy: 0.0022, scrap: 0.006, rain: 0.00004 };   // 1/m: how fast each hides what is behind it; rain's for each mm/h

// The shape, as the core has it: where the storm's cloud is, 0..1 of each kind, at a place of the storm's own level (r from the middle, th round from
// east, h up). No billows: this is what the looks toward the Sun go through, and what the walk skips empty air by.
export const SHAPE_GLSL = /* glsl */ `
  uniform vec4 uStormA;      // the radius of the strongest wind at the sea; its lean; the cloud's top; the wall's inner edge inside that radius
  uniform vec4 uStormB;      // the wall's thickness at the sea; wider by so much a metre up; where the storm ends; how many bands
  uniform vec4 uStormC;      // a band's crossing tangent; its half width; the bands from; to
  uniform vec4 uStormD;      // the canopy whole to so far from the middle; and beyond along the bands, so many times as wide; the moat outside the wall: clear to, grey from
  uniform vec3 uStormT;      // how far round the bands are; how far round the cores have gone; the flight's clock
  float stormBand(float r, float th, float wide) {
    float rm = uStormA.x + 3000.0 * uStormA.y;
    float reach = smoothstep(uStormC.z, uStormC.z + 10000.0, r) * (1.0 - smoothstep(uStormC.w - 30000.0, uStormC.w, r));
    if (reach <= 0.0) return 0.0;
    float on = th + log(r / rm) / uStormC.x - uStormT.x, turn = 6.2831853 / uStormB.w, off = on - turn * floor(on / turn + 0.5);
    float q = r * off * uStormC.x / sqrt(1.0 + uStormC.x * uStormC.x) / wide;
    return reach * exp(-q * q);
  }
  // wall, band, the grey deck, the canopy
  vec4 stormShape(float r, float th, float h) {
    float top = uStormA.z, rm = uStormA.x + uStormA.y * clamp(h, 0.0, 17000.0), ri = rm - uStormA.w, ro = ri + uStormB.x + uStormB.y * clamp(h, 0.0, top);
    float wall = smoothstep(ri - 600.0, ri + 600.0, r) * (1.0 - smoothstep(ro - 2500.0, ro + 2500.0, r)) * (1.0 - smoothstep(top - 1500.0, top, h)) * smoothstep(150.0, 500.0, h);
    float band = h < 11000.0 ? stormBand(r, th, uStormC.y) * smoothstep(400.0, 900.0, h) * (1.0 - smoothstep(9000.0, 11000.0, h)) : 0.0;
    float deck = 0.3 * smoothstep(ro + uStormD.z, ro + uStormD.w, r) * (1.0 - smoothstep(90000.0, 130000.0, r)) * smoothstep(1500.0, 2200.0, h) * (1.0 - smoothstep(6000.0, 7500.0, h));
    float canopy = smoothstep(ri, ri + 3000.0, r) * (1.0 - smoothstep(220000.0, 255000.0, r)) * smoothstep(11000.0, 12000.0, h) * (1.0 - smoothstep(14000.0, 15000.0, h));
    if (canopy > 0.0) canopy *= max(1.0 - smoothstep(uStormD.x, uStormD.x + 40000.0, r), stormBand(r, th, uStormD.y * uStormC.y));
    return vec4(wall, band, deck, canopy);
  }
`;

const MAIN = /* glsl */ `
  uniform mat3 uToStorm;     // three.js's axes to the storm's own: east and north at its middle, and up there
  uniform vec3 uEyeS;        // the eye from the Earth's middle, in those
  uniform vec3 uSunS;        // toward the Sun, in those
  uniform vec4 uFlash[${FLASHES}];   // lightning: where, in those, and how bright now
  uniform float uShare;
  ${SHAPE_GLSL}
  const float TOPMOST = 16200.0;
  const float SWELL = 2100.0;   // m: the most a face of cloud stands off from the shape's own by its billows

  vec2 shellCross(float b, float h) {   // the ray's two crossings of the shell at height h; x > y where it misses (earth-cumulus.js)
    float c = (uAlt - h) * (2.0 * RE + uAlt + h), disc = b * b - c;
    if (disc < 0.0) return vec2(1.0, -1.0);
    float s = sqrt(disc);
    float far = b < 0.0 ? -b + s : (c < 0.0 ? -c / (b + s) : -1.0);
    float near = b < 0.0 ? c / (-b + s) : -b - s;
    return vec2(near, far);
  }
  // A place of the storm's axes as r, th, h.
  vec3 levelOf(vec3 P) {
    float m = length(P);
    vec2 x = P.xy * (RE / m);
    return vec3(length(x), atan(x.y, x.x), m - RE);
  }
  float thickOf(vec4 s) { return ${f(THICK.cloud)} * s.x + ${f(THICK.band)} * s.y + ${f(THICK.deck)} * s.z + ${f(THICK.canopy)} * s.w; }
  // How thick the cloud is at P, 1/m, with its billows; foot: how wide a pixel is there, m.
  float cloudAt(vec3 P, vec3 L, float foot, out vec2 billow) {
    billow = vec2(0.0);
    if (L.x > uStormB.z || L.z > TOPMOST || L.z < 0.0) return 0.0;
    // the billows go round with the wind: with the cores near the wall, with the bands further out
    float spin = mix(uStormT.y, uStormT.x, smoothstep(40000.0, 80000.0, L.x)), cs = cos(spin), sn = sin(spin);
    vec3 q = vec3(cs * P.x + sn * P.y, -sn * P.x + cs * P.y, L.z * 1.3);
    vec4 g0 = textureLod(uGrain, q / 47000.0 + 0.61, grainLod(foot, 47000.0)), g1 = textureLod(uGrain, q / 9000.0, grainLod(foot, 9000.0)), g2 = textureLod(uGrain, TURN * q / 2300.0 + 0.37, grainLod(foot, 2300.0));
    float swell = 2200.0 * (g1.b - 0.5) + 350.0 * sin(L.z / 650.0 + 5.0 * g1.r);   // the wall's faces in tiers, as a stadium's
    #if STORM_FINE
      // the smaller billows, where there are pixels enough to show them as billows and not as specks
      swell += 520.0 * (g2.b - 0.5);
      if (foot < 60.0) swell += 240.0 * (textureLod(uGrain, q / 520.0 + 0.11, grainLod(foot, 520.0)).b - 0.5);
    #endif
    // the tops heave: domes over the wall's cores and along the bands, hollows between
    float heave = (1700.0 * (g1.b - 0.5) + 1500.0 * (g0.b - 0.5)) * smoothstep(8000.0, 12000.0, L.z);
    billow = vec2(swell, heave);
    vec4 s = stormShape(L.x + swell, L.y, L.z + heave);
    float band = s.y * smoothstep(0.30, 0.55, s.y + 0.55 * (g1.b - 0.5) + 0.25 * (g2.b - 0.5)) * (1.0 - smoothstep(5000.0 + 6000.0 * g0.r, 6500.0 + 6000.0 * g0.r, L.z));
    float deck = s.z * smoothstep(0.42, 0.68, g0.g + 0.45 * (g1.r - 0.5) + 0.15 * (g2.r - 0.5));
    // the canopy: whole over the middle, and toward its edge drawn out in fibres along the wind and torn
    float torn = smoothstep(60000.0, 200000.0, L.x);
    float canopy = s.w * smoothstep(0.55 * torn, 0.55 * torn + 0.3, g0.a + 0.5 * (g1.a - 0.5) + 0.25 * (g2.g - 0.5) + 0.2 - 0.2 * torn) * (0.55 + 0.45 * g1.b);
    // on the eye's floor, scraps of low cloud
    float rm = uStormA.x + uStormA.y * L.z, scrap = L.z < 1300.0 ? (1.0 - smoothstep(rm - uStormA.w - 6000.0, rm - uStormA.w - 2500.0, L.x)) * smoothstep(550.0, 700.0, L.z) * (1.0 - smoothstep(850.0 + 500.0 * g1.r, 950.0 + 500.0 * g1.r, L.z)) * smoothstep(0.86, 0.93, g2.b + 0.3 * (g1.g - 0.5)) * smoothstep(0.5, 0.65, g0.r) : 0.0;
    return thickOf(vec4(s.x, band, deck, canopy)) + ${f(THICK.scrap)} * scrap;
  }
  // The shape with the billows of another place near by, for the looks toward the Sun: so a face is where the walk found it, and the light falls off from there.
  float plainAt(vec3 P, vec2 billow) {
    vec3 L = levelOf(P);
    if (L.x > uStormB.z || L.z > TOPMOST || L.z < 0.0) return 0.0;
    return thickOf(stormShape(L.x + billow.x, L.y, L.z + billow.y));
  }
  // The rain under the cloud, mm/h, as the core has it but for its smallest parts.
  // swell: the billows there, for the rain stays inside the cloud's face where that stands out or in.
  float rainAt(vec3 L, float swell) {
    if (L.z > 6000.0) return 0.0;
    L.x += swell;
    float rm = uStormA.x + uStormA.y * clamp(L.z, 0.0, 17000.0), ri = rm - uStormA.w, qr = (L.x - (rm + 3000.0)) / 5000.0;
    float ro = ri + uStormB.x + uStormB.y * L.z;
    return (1.0 - smoothstep(4500.0, 6000.0, L.z)) * smoothstep(ri + 1500.0, ri + 3500.0, L.x) * (1.0 - smoothstep(200000.0, 260000.0, L.x)) * (60.0 * exp(-qr * qr) + 25.0 * stormBand(L.x, L.y, uStormC.y) + 3.0 * smoothstep(ro + uStormD.z, ro + uStormD.w, L.x) * (1.0 - smoothstep(120000.0, 180000.0, L.x)));
  }
  // How far a ray may go from a place before it can meet any cloud or rain, m: nought where there may be some here.
  float clearFor(vec3 L) {
    float rm = uStormA.x + uStormA.y * clamp(L.z, 0.0, 17000.0), ri = rm - uStormA.w;
    if (L.x < ri - SWELL - 600.0) {
      // in the eye: the wall, which leans, and the scraps on its floor
      float toWall = (ri - SWELL - 600.0 - L.x) / (1.0 + uStormA.y);
      float toScrap = L.z > 1400.0 ? L.z - 1400.0 : L.z < 500.0 ? 500.0 - L.z : 0.0;
      return min(toWall, toScrap);
    }
    // in the moat, between the wall and where the grey begins, under the canopy
    float ro = ri + uStormB.x + uStormB.y * min(L.z, uStormA.z), gap = min(L.x - (ro + SWELL), ro + uStormD.z - SWELL - L.x);
    if (gap > 0.0 && L.z < 9300.0) return min(gap / (1.0 + uStormA.y + uStormB.y), 9300.0 - L.z);
    if (L.z > 15000.0 + 1700.0) return L.z - 16700.0;   // over everything
    return 0.0;
  }

  void main() {
    vec3 d = rayDir(vNdc), o = -uEarthC, dS = uToStorm * d;
    float b = dot(o, d), ground = hitOf(d), t0, t1;
    gl_FragColor = vec4(0.0);
    // between the sea and the storm's top
    vec2 top = shellCross(b, TOPMOST);
    if (uAlt > TOPMOST) { if (top.x > top.y || top.y < 0.0 || b >= 0.0) return; t0 = top.x; t1 = ground > 0.0 ? ground : top.y; }
    else { t0 = 0.0; t1 = ground > 0.0 ? ground : top.y; }
    // and within its edge: a cylinder about the storm's own up
    float a = dot(dS.xy, dS.xy), bq = dot(uEyeS.xy, dS.xy), c = dot(uEyeS.xy, uEyeS.xy) - uStormB.z * uStormB.z;
    if (a < 1e-9) { if (c > 0.0) return; }
    else {
      float disc = bq * bq - a * c;
      if (disc <= 0.0) return;
      float s = sqrt(disc);
      t0 = max(t0, (-bq - s) / a);
      t1 = min(t1, (-bq + s) / a);
    }
    if (t0 >= t1) return;
    vec3 T, light = uSunE * skyLight(d, ground > 0.0, dot(d, uSun), T);
    float nu = dot(d, uSun), through = 1.0;
    ivec2 at = ivec2(gl_FragCoord.xy) & 3;
    int odd = at.x ^ at.y;
    float dither = (float(((odd & 1) << 3) | ((at.y & 1) << 2) | (odd & 2) | (at.y >> 1)) + 0.5) / 16.0;
    float t = t0, depth = 0.0, seen = 0.0, last = t0, inside = 6.0;   // inside: how thick the cloud is that the ray has gone through since it last came out of clear air (from an eye in cloud, no clear air yet)
    bool open_ = true;
    vec3 glow = vec3(0.0);
    // the walk's start staggered by the whole of its first stride; and every stride after is a share of how far off it is, so the stagger holds all the way
    t += dither * clamp(STORM_REACH * t, 200.0, 2600.0);
    for (int i = 0; i < STORM_STEPS; i++) {
      if (t > t1 || through < 0.02) break;
      float foot = t * uPixelAngle / uShare;
      vec3 P = uEyeS + dS * t, L = levelOf(P);
      // a long stride where the air is clear or thin, a short one in the thick of a cloud, which is soon seen through no further
      float thin = clamp(STORM_REACH * t, 200.0, 2600.0), thick = clamp(STORM_STRIDE * 0.035 * t, 30.0, 700.0);   // (a finer tier walks the thick of it finer; thin air is as well walked coarsely)
      float clear = clearFor(L);
      if (clear > thin) { last = t; open_ = true; inside = 0.0; t += clear; continue; }
      vec2 billow, none;
      float dens = cloudAt(P, L, foot, billow);
      float wet = rainAt(L, billow.x) * ${f(THICK.rain)};
      if (dens <= 1e-5 && wet <= 0.0) { last = t; open_ = true; inside = 0.0; t += thin; continue; }
      // into a cloud out of the clear: its face found between the two places by halving, so that it has one clean side whatever the steps
      if (open_ && dens > 0.003) {
        open_ = false;
        float lo = last, hi = t;
        for (int k = 0; k < 4; k++) {
          float m = 0.5 * (lo + hi);
          vec3 Pm = uEyeS + dS * m;
          if (cloudAt(Pm, levelOf(Pm), foot, none) > 0.003) hi = m; else lo = m;
        }
        // (and the first place in it is just under its face: what is seen of a cloud is its skin, and the looks toward the Sun are for the skin)
        if (hi < t - 0.25 * thick) { t = hi + dither * min(thick, 180.0); continue; }
      }
      if (dens <= 0.003) { last = t; open_ = true; }
      float fine = dens > 0.003 ? thick : clamp(1.2 / max(dens + wet, 1e-6), thick, thin);   // (nor through thin air by a stride that would hide all behind it at once)
      float mus = dot(normalize(P), uSunS);
      vec3 sun = airSun(L.z, mus), sky = airSky(mus);
      // what stands over the place: the canopy, and under it whatever cloud there is half way up to it (with the place's own billows, so that a face is a face)
      float under = max(0.0, 11000.0 - L.z);
      float roof = thickOf(stormShape(L.x + billow.x, L.y, 12800.0)) * clamp(14300.0 - L.z, 0.0, 2600.0) + (under > 0.0 ? thickOf(stormShape(L.x + billow.x, L.y, L.z + 0.5 * under)) * under : 0.0);
      // the Sun's way in. Close by, how much of the cloud itself, billows and all, stands a few hundred metres toward it: so a billow is bright where it
      // bulges to the Sun and goes over into shade round its side, by degrees. Further off, by lengthening looks through the shape with this place's
      // billows, which is what puts the far side of the wall in the near side's shadow.
      // (through rain and thin grey there are no faces to light: there what stands overhead says it all, and the looks are saved)
      float way = 0.0, toward = 0.0;
      if (dens > 0.003) {
        vec3 Pn = P + uSunS * 450.0;
        toward = cloudAt(Pn, levelOf(Pn), max(foot, 150.0), none);
        #if STORM_LOOKS >= 3
          way = 1300.0 * plainAt(P + uSunS * 1500.0, billow) + 3800.0 * plainAt(P + uSunS * 3800.0, billow);
        #else
          way = 4500.0 * plainAt(P + uSunS * 2600.0, billow);
        #endif
      }
      way += 600.0 * toward + 0.8 * roof;   // (the Sun stands high: what is overhead is nearly what is toward it, beyond where the looks reach)
      // (way is how thick, as a number of mean free paths: light handed on from drop to drop gets far deeper in than a straight beam does)
      float lit = 0.70 * exp(-0.14 * way) + 0.30 / (1.0 + 0.10 * way);
      // and from the side, where a face stands in clear air: the whole sky and the cloud across the way light it, the less the deeper in
      // (under the canopy the face has no sky to stand in; and a hollow of it sees less of what there is than a bulge does)
      float rmP = uStormA.x + uStormA.y * L.z, midWall = rmP - uStormA.w + 0.5 * (uStormB.x + uStormB.y * L.z);
      float bulge = clamp(0.5 + (L.x < midWall ? billow.x : -billow.x) / 4200.0, 0.0, 1.0);
      float faced = exp(-0.8 * inside) * (1.0 - 0.8 * stormShape(L.x, L.y, 12800.0).w) * (0.45 + 0.75 * bulge);
      float roofed = max((0.07 + 0.93 * exp(-0.30 * roof)) * (0.55 + 0.6 * bulge), 0.85 * faced);
      vec3 c0 = sun * (0.34 * lit + 0.30 * airPhaseM(nu) * lit * exp(-0.5 * way) + 0.07 * faced * max(mus, 0.0)) + sky * (0.92 / PI) * roofed * vec3(0.92, 1.0, 0.95);
      for (int k = 0; k < ${FLASHES}; k++) {
        if (uFlash[k].w <= 0.0) continue;
        float far = length(P - uFlash[k].xyz);
        c0 += vec3(0.72, 0.80, 1.0) * uFlash[k].w * exp(-far / 2600.0) / (1.0 + far * far / 640000.0);
      }
      float stride = min(fine, max(t1 - t, 1.0));
      float hide = 1.0 - exp(-(dens + wet) * stride);
      // rain is darker than cloud: it takes light and gives little back
      float share = dens / max(dens + wet, 1e-9);
      glow += through * hide * uSunE * c0 * (0.25 + 0.75 * share);
      depth += through * hide * t;
      seen += through * hide;
      through *= 1.0 - hide;
      inside += dens * stride;
      t += fine;
    }
    if (seen <= 0.0) return;
    // the air before it. From within the air: what a path so long lets by, at the air's thickness half way between the eye and the cloud (airfield-view.js);
    // from over the air: by how much of the ray's whole air lies nearer than the cloud does (earth-cumulus.js), which on a level ray is nought over nought
    float tc = depth / seen, upc = dot(-d, normalize(o + d * tc)), zc = max(0.0, length(o + d * tc) - RE);
    vec3 Tc;
    if (uAlt > 40000.0) Tc = uAlt > AIR_TOP ? airT(zc, upc) : clamp(airT(zc, upc) / max(airT(uAlt, -b / (RE + uAlt)), vec3(1e-3)), 0.0, 1.0);
    else { float mid = 0.5 * (uAlt + zc); Tc = exp(-tc * (AIR_R * exp(-mid / 8000.0) + AIR_MX * exp(-mid / 1200.0))); }
    vec3 before = light * clamp((1.0 - Tc) / max(1.0 - T, vec3(1e-3)), 0.0, 1.0);
    gl_FragColor = vec4(glow * Tc + before * seen, seen);
  }
`;

// The average over 4 by 4 texels, by four looks each at a corner where four meet (earth-cumulus.js, SMOOTH): the walk's sixteen starts go out exactly.
const SMOOTH = /* glsl */ `
  precision highp float;
  uniform sampler2D uRaw;
  void main() {
    vec2 px = 1.0 / vec2(textureSize(uRaw, 0)), at = gl_FragCoord.xy * px;
    gl_FragColor = 0.25 * (textureLod(uRaw, at + px * vec2(-0.5, -0.5), 0.0) + textureLod(uRaw, at + px * vec2(1.5, -0.5), 0.0)
      + textureLod(uRaw, at + px * vec2(-0.5, 1.5), 0.0) + textureLod(uRaw, at + px * vec2(1.5, 1.5), 0.0));
  }
`;

// Laid over the picture: the cloud's light through the print, as the globe's own goes; and over the craft's pixels only as much of it as lies nearer
// than the craft.
const LAID = /* glsl */ `
  precision highp float;
  uniform sampler2D uCloud;
  uniform sampler2D uCraftDepth;
  uniform vec2 uCraftRange;
  uniform float uCraftOn;
  uniform vec2 uInvPicture;
  uniform mat4 uInvProj;
  uniform float uNearThick;    // 1/m: how thick the air is with cloud and rain where the eye is
  uniform vec3 uNearLight;     // and what it shines with there, where the walk found none behind the craft
  ${PRINT_GLSL}
  void main() {
    vec2 uv = gl_FragCoord.xy * uInvPicture;
    vec4 v = textureLod(uCloud, uv - 0.5 / vec2(textureSize(uCloud, 0)), 0.0);
    float a = clamp(v.a, 0.0, 1.0);
    vec3 light = a > 1e-4 ? v.rgb / a : uNearLight;
    if (uCraftOn > 0.5) {
      float z = texture2D(uCraftDepth, uv).r;
      if (z < 1.0) {
        float n = uCraftRange.x, fr = uCraftRange.y, depth = n * fr / (fr - z * (fr - n));
        vec4 view = uInvProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
        float far = depth * length(view.xyz / view.w) / max(-view.z / view.w, 1e-4);
        a = min(a, 1.0 - exp(-uNearThick * far));
      }
    }
    if (a <= 0.0) discard;
    gl_FragColor = vec4(print(light) * a, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** The pass: walked into its own texture at a share of the picture's size, smoothed, and laid over the picture that is bound. */
export class StormCloud {
  constructor(earth, tier) {
    const q = this.q = TIERS[tier] || TIERS.medium;
    this.uniforms = {
      ...earth.uniforms,
      uPixelAngle: earth.uniforms.uPixelAngle,
      uToStorm: { value: new THREE.Matrix3() }, uEyeS: { value: new THREE.Vector3() }, uSunS: { value: new THREE.Vector3(0, 0, 1) },
      uStormA: { value: new THREE.Vector4() }, uStormB: { value: new THREE.Vector4() }, uStormC: { value: new THREE.Vector4() }, uStormD: { value: new THREE.Vector4() }, uStormT: { value: new THREE.Vector3() },
      uFlash: { value: Array.from({ length: FLASHES }, () => new THREE.Vector4()) }, uShare: { value: q.share },
    };
    const shader = earth.shaderWith(MAIN);
    this.walk = new THREE.ShaderMaterial({
      ...shader, uniforms: this.uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
      defines: { ...shader.defines, STORM_STEPS: q.steps, STORM_LOOKS: q.looks, STORM_FINE: q.fine, STORM_STRIDE: (40 / q.steps).toFixed(3), STORM_REACH: q.reach.toFixed(3) },
    });
    this.smooth = new THREE.ShaderMaterial({
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: SMOOTH, uniforms: { uRaw: { value: null } },
      depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    });
    this.depth = new CraftDepth();
    this.laidUniforms = {
      uCloud: { value: null }, uCraftDepth: this.depth.uniforms.uCraftDepth, uCraftRange: this.depth.uniforms.uCraftRange, uCraftOn: this.depth.uniforms.uCraftOn,
      uInvPicture: { value: new THREE.Vector2(1, 1) }, uInvProj: earth.uniforms.uInvProj, uNearThick: { value: 0 }, uNearLight: { value: new THREE.Vector3() },
      uGain: earth.uniforms.uGain, uLook: earth.uniforms.uLook,
    };
    this.laid = new THREE.ShaderMaterial({
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: LAID, uniforms: this.laidUniforms,
      depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(tri, this.walk);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.raw = this.target = null;
    this.size = new THREE.Vector2();
    this.cut = new THREE.Vector4();
  }

  // Its passes, for warm.js: [thing, camera, whether it is drawn to the screen]. screen: the picture goes straight to the canvas (low), and what is laid over it with it.
  asides(camera, craft, screen) { return [...[this.walk, this.smooth].map((m) => [new THREE.Mesh(this.mesh.geometry, m), camera]), [new THREE.Mesh(this.mesh.geometry, this.laid), camera, screen], ...(craft ? this.depth.asides(craft) : [])]; }
  get materials() { return [this.walk, this.smooth, this.laid, this.depth.material]; }

  // Drawn over the picture bound now. near: { thick, light } where the eye is, or null where no cloud or rain is about it; craft: the craft, or null
  // where it is not in the picture (from its own seat).
  draw(renderer, camera, near, craft) {
    const target = renderer.getRenderTarget(), share = this.q.share;
    const size = target ? this.size.set(target.width, target.height) : renderer.getDrawingBufferSize(this.size);
    const W = size.x, H = size.y, w = Math.max(1, Math.ceil(W * share)), h = Math.max(1, Math.ceil(H * share));
    if (!this.target) {
      const made = (name) => {
        const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
        t.texture.name = name;
        return t;
      };
      this.raw = made('orbit.storm.raw');
      this.target = made('orbit.storm');
    } else if (this.target.width !== w || this.target.height !== h) {
      this.raw.setSize(w, h);
      this.target.setSize(w, h);
    }
    // the craft stands before the cloud wherever it is in the picture: over its pixels only what cloud lies nearer than it, which in clear air is none
    if (craft) {
      this.depth.draw(renderer, craft, camera, W, H);
      this.laidUniforms.uNearThick.value = near ? near.thick : 0;
      if (near) this.laidUniforms.uNearLight.value.set(...near.light);
    } else this.depth.uniforms.uCraftOn.value = 0;
    for (const t of [this.raw, this.target]) cutAlike(renderer, target, t, share, this.cut);
    this.laidUniforms.uCloud.value = null;   // never read while it is drawn into
    this.mesh.material = this.walk;
    renderer.setRenderTarget(this.raw);
    renderer.render(this.scene, camera);
    this.mesh.material = this.smooth;
    this.smooth.uniforms.uRaw.value = this.raw.texture;
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, camera);
    this.smooth.uniforms.uRaw.value = null;
    renderer.setRenderTarget(target);
    this.laidUniforms.uCloud.value = this.target.texture;
    this.laidUniforms.uInvPicture.value.set(1 / W, 1 / H);
    this.mesh.material = this.laid;
    renderer.render(this.scene, camera);
  }

  bytes() { return this.target ? 2 * this.target.width * this.target.height * 8 : 0; }

  dispose() {
    this.raw?.dispose();
    this.target?.dispose();
    this.depth.dispose();
    for (const m of [this.walk, this.smooth, this.laid]) m.dispose();
    this.mesh.geometry.dispose();
  }
}

export { RE };
