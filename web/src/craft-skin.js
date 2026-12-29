// The craft's one material. Every opaque part of it, moving or still, is one mesh in one call; what a surface is
// comes with its corners (craft-mesh.js): a zone, a colour, how rough, how metallic, which glow lights it. The
// patterns are drawn here, in the craft's own metres, from where a point was before anything moved: panels
// and their seams, the belly's tiles, the carbon of the leading edges, the petals, the lettering. A line is drawn
// as the share of a pixel it covers, so it is sharp close up and fades to its mean far off, and never shimmers.
//
// The light the flight throws on the craft (the plume's, the entry's, the lamps' spill) is worked out here too,
// from a few uniforms, rather than by adding lights to the scene: every light added to a three.js scene is paid for
// by every surface in it, and switching one on or off compiles every material again. MIT.

import * as THREE from 'three';
import { SHEET, SPREAD, marksSheet } from './craft-marks.js';
import { RING } from './core.js';
import { EDGE } from './ring-sun.js';

const v4 = (a) => `vec4(${a.map((x) => x.toFixed(5)).join(', ')})`;

const VERT_HEAD = /* glsl */ `
  attribute vec4 tone;
  attribute vec3 surf;
  attribute vec2 mark;
  varying vec3 vAt;
  varying vec3 vUp;
  varying vec2 vPaint;
  varying vec2 vMark;
  varying vec3 vTone;
  varying vec3 vSurf;
  flat varying int vZone;
`;

const FRAG_HEAD = /* glsl */ `
  varying vec3 vAt;        // where the point was drawn, the craft's frame, m
  varying vec3 vUp;        // and its normal there
  varying vec2 vPaint;     // its place in the paint, m
  varying vec2 vMark;      // on the top: the canopy's height over the body, and how far out on the wing, m; on a fin: inside its dark edge
  varying vec3 vTone;
  varying vec3 vSurf;
  flat varying int vZone;
  uniform sampler2D uMarks;
  uniform float uGlow[8];
  uniform vec3 uGlowTint[8];
  uniform float uSkin12[8];
  uniform float uWear12[8];
  uniform float uBias12;
  // Aircraft mesh axes are forward, up, right. Zone samples stay fixed
  // to the skin when the pilot rolls. Blend over the shoulder of the hull.
  float region12(float samples[8]) {
    bool leftWing=vAt.z<0.0;
    if(vZone==7)return vAt.x>4.0?samples[5]:(leftWing?samples[6]:samples[7]);
    float body=mix(samples[1],samples[2],smoothstep(-0.42,0.42,vUp.y+0.19*vAt.y));
    float wing=leftWing?samples[3]:samples[4];
    body=mix(body,wing,smoothstep(2.5,4.0,abs(vAt.z)));
    return mix(body,samples[0],smoothstep(12.6,15.8,vAt.x));
  }
  uniform vec3 uHot;                 // K: the nose's carbon, the leading edges', the belly's tiles
  uniform vec4 uLamp[6];             // light thrown on the craft: view space place, and the size of its source, m (two the plumes', four a deck's floods)
  uniform vec3 uLampColour[6];
  uniform float uSunIn;              // how much of the Sun gets in to where it stands: over the Ring's walls, on its deck
  uniform vec3 uFlow;                // the entry's glowing air: which way it comes from, view space
  uniform vec3 uFlowColour;
  uniform vec4 uInspection26;         // centre of the pedestrian's local work light, m
  uniform vec3 uFill;                // light from below and about where the sky's is none (a deck's lamps)
  uniform vec3 uSunAt;               // the way to the Sun, the craft's frame
  uniform float uChar;               // how far it has burnt, 0 to 1
  uniform vec3 uCabin;               // the panel's own light on the cabin round it
  uniform vec4 uPrint;               // earth.js's: the exposure, the middle grey, the scale's steepness under it and over it
  uniform float uSky2;               // the reflected Earth and sky come printed already (earth.js): what takes that off, before the craft is printed
  uniform float uSky;                // how much of the scene's own sky light to take: the reflected sky has most of it already
  uniform float uNight;              // 0 in the Sun, 1 out of it: the fins' floodlights
  uniform sampler2D uPanel;          // what the panel's three displays show, side by side (craft-panel.js)

  float sq(float x) { return x * x; }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.317, 289.173))) * 45758.547); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  // The share of a pixel, px wide, that a line of half width w covers, d from its middle.
  float line(float d, float w, float px) { return clamp((w - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px) * (1.0 - smoothstep(4.0 * w, 9.0 * w, px)); }   // and gone where it would only dot
  float inside(float d) { return clamp(d / max(fwidth(d), 1e-5) + 0.5, 0.0, 1.0); }
  // The share of a pixel that a band from a to b covers, e being where the pixel's middle is: right however thin the band is
  // against the pixel, as it is seen along the wing.
  float band(float e, float a, float b) { float w = max(fwidth(e), 1e-5); return clamp((min(e + 0.5 * w, b) - max(e - 0.5 * w, a)) / w, 0.0, 1.0); }
  // The distance to the nearest of a set of evenly spaced lines, and which of them is the one below.
  float near(float x, float step) { return (0.5 - abs(fract(x / step) - 0.5)) * step; }
  // Ink from the sheet: p from 0 to 1 over the cell, h the cell's height, m.
  float ink(vec2 p, vec4 cell, vec2 size) {   // size: the cell's length and height, m
    if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 0.0;
    float d = (textureLod(uMarks, cell.xy + p * cell.zw, 0.0).r - 0.5) * ${(2 * SPREAD).toFixed(3)} * size.y;
    vec2 g = fwidth(p * size);
    float px = max(max(g.x, g.y), 1e-4), stroke = 0.20 * size.y;
    return clamp(d / px + 0.5, 0.0, 1.0) * min(1.0, stroke / px);
  }
  // A hot surface's light, by Planck's law in three wavelengths (Wien's end of it, exact enough under 4,000 K),
  // scaled so that red at 1,500 K is 1: as bright as a white wall in the Sun. fx-math.js has the same.
  vec3 hotLight(float T) {
    if (T < 700.0) return vec3(0.0);
    const vec3 L = vec3(0.61, 0.55, 0.465);
    return 5.698e5 * pow(L, vec3(-5.0)) * exp(-14388.0 / (L * T));
  }
`;

// The colour, the roughness, the metal and the relief at a point, by its zone.
const PAINT = /* glsl */ `
  vec3 paint = vTone;
  float rough = vSurf.x, metal = vSurf.y, relief = 0.0, seen = 0.0;
  float dark = 0.0, accent = 0.0;
  vec2 q = vPaint;
  vec2 px = max(fwidth(q), vec2(1e-4));
  float side = vAt.z < 0.0 ? -1.0 : 1.0;
  if (vZone == 1 || vZone == 4) {
    // The painted areas, each edge where a distance passes nought. On the top: the nose's carbon cap, the glare panel
    // from the windscreen to it, the canopy's visor (all of its screen, and its flanks up to the roof line), the wings a
    // greyer white than the body, and a slash across each outer wing in the accent, along its leading edge.
    // On a fin: its edge, and the accent over its tip and in a line below.
    if (vZone == 1) {
      float az = abs(vAt.z), cap = vAt.x - 14.75 + 0.35 * az;
      float ahead = vAt.x - 13.5;   // the glare panel: waisted, and flared to meet the cap
      float glare = min(0.40 + ahead * ahead * (ahead > 0.0 ? 0.42 : 0.12) - az, vAt.x - 12.25);
      // the visor: from a line under the windows up to the roof's edge, over the top by the windscreen, raked at its tail
      float under = vAt.y - (0.93 - 0.05 * smoothstep(9.6, 11.4, vAt.x) + 0.10 * smoothstep(11.6, 12.9, vAt.x));
      float roof = max((vAt.x - 10.84) * 0.8, 1.475 - vAt.y);
      float visor = min(min(under, roof), min((vAt.x - 9.02 + (vAt.y - 1.2) * 0.75) * 0.8, 1.55 - az));
      dark = max(inside(cap), max(inside(glare), inside(visor)));
      float edge = (min(max(1.95 + 0.229 * (9.5 - vAt.x), 4.7 + 0.4526 * (-2.5 - vAt.x)), 9.0) - az) * 0.91;
      accent = max(band(edge, 0.72, 1.12), band(edge, 1.27, 1.37)) * inside(-3.3 - vAt.x - 0.45 * edge);
      // the wing's greyer white, from a line along the body's foot
      float foot = 2.40 + 0.95 * (1.0 - smoothstep(-13.4, 0.0, vAt.x)) - 0.28 * smoothstep(1.0, 9.5, vAt.x);
      paint = mix(paint, paint * vec3(0.80, 0.815, 0.835), max(vMark.y, inside(az - foot)));
    } else {
      float top = (q.y - 3.62) - 0.42 * (vAt.x + 14.0);
      accent = max(inside(top), band(top, -0.36, -0.22));
      dark = inside(vMark.x);
    }
    // white: panels in rows along the body, each a shade of its own, their seams, and the wear on them
    #if DETAIL > 0
      float tall = vZone == 4 ? 0.98 : 1.12;
      float row = floor(q.y / tall);
      float shift = hash(vec2(row, 7.0 + side)) * 2.1;
      float wide = 1.55 + 0.75 * hash(vec2(row, 3.0));
      float col = floor((q.x + shift) / wide);
      float own = hash(vec2(col, row) + side * 13.0);
      paint *= 0.955 + 0.07 * own;
      rough += (own - 0.5) * 0.10;
      float s1 = line(near(q.y, tall), 0.009, px.y), s2 = line(near(q.x + shift, wide), 0.009, px.x);
      seen = max(s1, s2);
      if (vZone == 1 && abs(vAt.z) < 2.6 && vAt.x < 4.75 && vAt.x > -7.0) {   // the bay's doors: a hinge line, five frames
        float bay = max(line(q.y - 1.72, 0.013, px.y), line(near(vAt.x - 4.7, 2.325), 0.013, px.x) * step(q.y, 1.72));
        seen = max(seen, bay * 1.2);
      }
      #if DETAIL > 1
        // access panels in one cell in five, and fasteners along the seams, close up
        vec2 in1 = vec2(fract((q.x + shift) / wide) * wide, fract(q.y / tall) * tall);
        if (own > 0.8) {
          vec2 d = abs(in1 - vec2(wide, tall) * 0.5) - vec2(wide * 0.26, tall * 0.28);
          seen = max(seen, line(max(d.x, d.y), 0.005, max(px.x, px.y)) * 0.8);
        }
        float rivet = length(vec2(near(q.x + shift, 0.09), near(q.y, tall) - 0.035));
        seen = max(seen, clamp((0.008 - rivet) / max(px.x, px.y) + 0.5, 0.0, 1.0) * (1.0 - smoothstep(0.01, 0.03, max(px.x, px.y))) * 0.5);
      #endif
      float streak = noise(vec2(q.x * 0.5, q.y * 5.0 + own)) * noise(vec2(q.x * 0.11, q.y * 1.3));
      paint *= 1.0 - 0.13 * streak;
      rough += 0.10 * streak;
    #endif
    // soot toward the tail and up the fins' roots, laid on by the drive
    float soot = (1.0 - smoothstep(-15.8, -11.5, vAt.x)) * (0.35 + 0.65 * noise(vAt.xz * vec2(0.9, 2.6))) * (vZone == 4 ? (1.0 - smoothstep(0.4, 3.4, q.y)) : 1.0);
    paint = mix(paint, vec3(0.15, 0.145, 0.14), (vZone == 4 ? 0.32 : 0.50) * soot);
    paint = mix(paint, vec3(0.86, 0.17, 0.02), accent);
    // the lettering: the name on each flank, the number and the emblem on the wings and the fins
    float letters = 0.0;
    if (vZone == 1) {
      float along = (vAt.x + 4.55) / 8.9;
      letters = ink(vec2(side > 0.0 ? along : 1.0 - along, (2.92 - q.y) / 1.1), ${v4(SHEET.name)}, vec2(8.9, 1.1)) * step(abs(vAt.z), 2.6);
      if (vAt.x < -7.2 && abs(vAt.z) > 3.0) {
        vec2 p = side > 0.0 ? vec2((abs(vAt.z) - 4.15) / 2.7, (vAt.x + 11.55) / 1.8) : vec2((-vAt.z - 4.75) / 1.9, (vAt.x + 11.55) / 1.9);
        letters = max(letters, side > 0.0 ? ink(p, ${v4(SHEET.number)}, vec2(2.7, 1.8)) : ink(vec2(1.0 - p.x, p.y), ${v4(SHEET.emblem)}, vec2(1.9)));
      }
    } else {
      bool outer = vUp.z * side > 0.0;
      vec2 p = vec2((vAt.x + 14.35) / 1.7, (q.y - 1.85) / 1.7);
      if (outer) letters = ink(vec2(side > 0.0 ? p.x : 1.0 - p.x, p.y), ${v4(SHEET.emblem)}, vec2(1.7));
    }
    letters *= 1.0 - accent;
    paint = mix(paint, vec3(0.03, 0.032, 0.036), letters);
    vec3 night = vAt.x > 14.2 || vZone == 4 ? vec3(0.05, 0.05, 0.054) : vec3(0.022, 0.023, 0.026);
    paint = mix(paint, night, dark);
    rough = mix(rough, vAt.x > 9.0 && vAt.x < 12.9 && vAt.y > 0.9 ? 0.22 : 0.6, dark);
    paint *= 1.0 - 0.62 * min(1.0, seen) * (1.0 - 0.7 * dark);
    relief = -0.004 * seen;
  } else if (vZone == 2) {
    // the belly's tiles, laid like bricks, each its own shade, a few newer, the gaps between
    #if DETAIL == 0
      // Resolve the actual heat-tile pattern within arm's reach. Keep
      // the lean distant shader on low, including in the cockpit.
      if (uInspection26.w > 0. && dot(vViewPosition,vViewPosition)<36.) {
        float t=.17, r=floor(q.y/t), xo=q.x+mod(r,2.)*.5*t;
        float shade=hash(vec2(floor(xo/t),r)+side*5.);
        float k=1.-smoothstep(2.5,6.,length(vViewPosition));
        paint=mix(paint,paint*(.65+.76*shade)+vec3(.008,.008,.007),k);
        seen=k*max(line(near(q.y,t),.0045,px.y),line(near(xo,t),.0045,px.x));
      }
    #else
      float t = 0.17, r = floor(q.y / t), xo = q.x + mod(r, 2.0) * 0.5 * t;
      vec2 id = vec2(floor(xo / t), r);
      float h = hash(id + side * 5.0), g = hash(id * 1.7 + 3.1);
      float shade = 0.62 + 0.75 * h;
      if (g > 0.975) shade = 3.0; else if (g < 0.05) shade = 0.32;
      float far = smoothstep(0.06, 0.26, max(px.x, px.y));
      paint *= mix(shade, 1.02, far);
      seen = max(line(near(q.y, t), 0.0045, px.y), line(near(xo, t), 0.0045, px.x));
      rough = clamp(rough + (h - 0.5) * 0.22 * (1.0 - far), 0.0, 1.0);
      // paler where the air has scoured them, back from the nose and the edges: broad and faint, for fine and strong, under a low Sun, it was the grain of a plank
      float scour = noise(vec2(q.x * 0.16, q.y * 0.9)) * noise(vec2(q.x * 0.5 + 4.0, q.y * 2.3));
      paint += vec3(0.021, 0.02, 0.0195) * scour;
    #endif
    paint *= 1.0 - 0.75 * seen;
    relief = -0.007 * seen;
  } else if (vZone == 3) {
    // the leading edges' carbon, in lengths along them
    #if DETAIL > 0
      float len = 0.72, own = hash(vec2(floor(q.x / len), 2.0));
      paint *= 0.82 + 0.4 * own;
      seen = line(near(q.x, len), 0.008, px.x);
      rough += (own - 0.5) * 0.12 + 0.08 * noise(q * vec2(9.0, 14.0));
    #endif
    paint *= 1.0 - 0.7 * seen;
    relief = -0.006 * seen;
  } else if (vZone == 5) {
    // hot metal: petals and their seams, scored along the flow
    #if DETAIL > 0
      float score = noise(vec2(q.y * 210.0, q.x * 1.3));
      paint *= 0.78 + 0.42 * score;
      rough += 0.16 * (score - 0.5);
      seen = line(near(q.y, 0.0625) * 6.3, 0.010, max(px.y * 6.3, 1e-3));
    #endif
    paint *= 1.0 - 0.6 * seen;
  } else if (vZone == 6) {
    #if DETAIL > 0
      float z = abs(abs(vAt.z) - (abs(vAt.x) < 6.0 ? 3.5 : 0.0));
      float tread = line(near(z - 0.06, 0.075), 0.007, max(fwidth(z), 1e-4));
      paint *= 1.0 - 0.5 * tread;
    #endif
  } else if (vZone == 8) {
    paint = vec3(0.012);   // a display's face, dark glass: its corner's colour is which of the three it is
  } else if (vZone == 7) {
    // a well: frames across it, pipes along it, darker the deeper
    paint *= 0.62 + 0.38 * step(0.13, near(vAt.x, 0.52)) - 0.25 * line(near(vAt.z + 0.1, 0.34) - 0.03, 0.02, max(fwidth(vAt.z), 1e-4));
    paint *= mix(1.0, 0.35, smoothstep(-1.0, 0.1, vAt.y) * step(vAt.y, 0.3));
  }
  if (uChar > 0.0) {   // soot, thickest where the pieces tore apart; and the inside of the skin, seen where they did
    float torn = min(min(abs(vAt.x - 7.7), abs(vAt.x + 9.4)), abs(abs(vAt.z) - 2.72));
    float soot = uChar * clamp(0.35 + 1.1 * noise(vAt.xz * 1.3) - 0.22 * torn + 0.5 * (1.0 - smoothstep(-10.0, 4.0, vAt.x)), 0.0, 1.0);
    paint = mix(paint, vec3(0.022, 0.021, 0.020), 0.86 * soot);
    rough = mix(rough, 0.9, soot);
    #ifdef DOUBLE_SIDED
      if (!gl_FrontFacing) {   // green primer, frames across it every half metre and stringers along
        vec2 f = vec2(vAt.x / 0.52, (abs(vAt.z) + 0.7 * vAt.y) / 0.34), e = abs(fract(f) - 0.5), w = fwidth(f);
        float ribs = max(1.0 - smoothstep(0.07, 0.07 + w.x + 0.02, e.x), 0.7 * (1.0 - smoothstep(0.05, 0.05 + w.y + 0.02, e.y)));
        paint = mix(vec3(0.045, 0.052, 0.022), vec3(0.16, 0.17, 0.075), ribs) * (1.0 - 0.8 * soot); rough = 0.8; metal = 0.0;
      }
    #endif
  }
  if(uSkin12[0]>0.0 && ((vZone>=1 && vZone<=4)||vZone==7)){
    float erosion=region12(uWear12);
    float speckle=noise(vAt.xz*vec2(0.65,3.7)+vAt.y);
    float burnt=smoothstep(.02,.82,erosion*(.72+.6*speckle))*.85;
    paint=mix(paint,vec3(.063,.039,.030)*(.6+.6*speckle),burnt);
    rough=mix(rough,.93,burnt);
  }
  diffuseColor.rgb = paint;
`;

// What shines: the glows a surface carries, the heat of the entry on the carbon and the tiles, the panel's pictures.
const SHINE = /* glsl */ `
  {
    int which = int(vSurf.z + 0.001);
    float share = fract(vSurf.z + 0.001);
    if (which > 0) {
      vec3 g = uGlowTint[which] * uGlow[which] * share * share;
      if (vZone == 8) g = texture2D(uPanel, vec2((vTone.r - 1.0 + vPaint.x) / 3.0, vPaint.y)).rgb * uGlow[which] * share;
      if (vZone == 9) g = vTone * uGlow[which] * share;
      if(which==1)g*=max(0.0,1.0+sign(vAt.z)*uBias12);
      totalEmissiveRadiance += g;
    }
    if(uSkin12[0]>0.0) {
      if((vZone>=1 && vZone<=4)||vZone==7) {
        float T=region12(uSkin12);
        if(T>700.0)totalEmissiveRadiance+=4.0*hotLight(T);
      }
    } else if (uHot.x > 700.0 && vZone >= 1 && vZone <= 4) {
      // by where a point is, whatever it is painted: hottest at the nose, along the edges and under the belly, falling off
      // smoothly on to the white; a brighter light than Planck's alone, for a camera set to see it (chosen: four times)
      float az = abs(vAt.z), away = max(0.0, (min(max(1.95 + 0.229 * (9.5 - vAt.x), 4.7 + 0.4526 * (-2.5 - vAt.x)), 9.0) - az) * 0.91), nose = max(0.0, 15.9 - vAt.x);
      float low_ = (1.0 - smoothstep(-0.55, 0.15, vUp.y)), T = 0.0;
      T = max(T, uHot.x * (1.02 - 0.055 * nose - 0.10 * max(0.0, vUp.y)) * step(nose, 9.0));
      T = max(T, uHot.y * (1.0 - 0.34 * max(0.0, away - 0.25) - 0.004 * (16.0 - vAt.x)) * step(vAt.y, 0.9));
      T = max(T, uHot.z * (0.92 + 0.12 * smoothstep(-13.0, 14.0, vAt.x) + 0.04 * hash(floor(vPaint / 0.17)) + 0.05 * seen) * low_);
      if (vZone == 4) T = uHot.y * (0.95 - 0.5 * inside(-vMark.x + 0.25) - 0.03 * vPaint.y);
      totalEmissiveRadiance += 4.0 * hotLight(T);
    }
  }
`;

// Relief from a height that varies over the picture: the normal leaned by its slopes (three.js's own bump map does
// the same from a texture).
const RELIEF = /* glsl */ `
  #if DETAIL > 0
  {
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1);
    vec3 lean = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2);
    normal = normalize(abs(det) * normal - lean);
  }
  #endif
`;

const CABIN = /* glsl */ `
    if (vZone == 9 || vZone == 8) {
      // Let the light enter through the swept windscreen, side lights and
      // the clear crown aft of the bow. Use local metres for both eyes.
      vec3 s = uSunAt;
      float t = (1.05 + (12.4 - vAt.x) * 0.45 - vAt.y) / max(s.y + 0.45 * s.x, 1e-3);
      vec3 w = vAt + s * t;
      float in_ = s.y + 0.45 * s.x > 0.02 ? (1.0 - smoothstep(0.55, 0.62, abs(w.z))) * smoothstep(10.88, 10.98, w.x) * (1.0 - smoothstep(12.32, 12.45, w.x)) : 0.0;
      if (abs(s.z) > 0.05) {
        vec3 e = vAt + s * ((sign(s.z) * 0.98 - vAt.z) / s.z);
        in_ = max(in_, smoothstep(1.06, 1.14, e.y) * (1.0 - smoothstep(1.40, 1.50, e.y)) * smoothstep(9.45, 9.55, e.x) * (1.0 - smoothstep(11.85, 12.0, e.x)));
        float sill = 0.43 + 0.58 * smoothstep(9.16, 10.25, e.x);
        float side = smoothstep(8.12, 8.30, e.x) * (1.0 - smoothstep(10.45, 10.56, e.x));
        in_ = max(in_, side * smoothstep(sill, sill + 0.12, e.y) * (1.0 - smoothstep(1.52, 1.72, e.y)));
      }
      if (s.y > 0.03) {
        vec3 roof = vAt + s * (max(0.0, 1.72 - vAt.y) / s.y);
        float pane = smoothstep(8.10, 8.26, roof.x) * (1.0 - smoothstep(10.47, 10.56, roof.x));
        in_ = max(in_, pane * (1.0 - smoothstep(0.76, 1.03, abs(roof.z))));
      }
      reflectedLight.directDiffuse *= in_;
      reflectedLight.directSpecular *= in_;
      float aft = smoothstep(7.91, 8.22, vAt.x) * (1.0 - smoothstep(9.18, 10.40, vAt.x));
      float high = smoothstep(0.25, 1.26, vAt.y);
      reflectedLight.indirectDiffuse *= 0.30 + 0.35 * smoothstep(0.7, 1.4, vAt.y) + 0.28 * aft;
      reflectedLight.indirectSpecular *= 0.25 + 0.32 * aft;
      // Sky and bounce from the pale sill on the second row. Leave the
      // night exposure and the luminous displays in front alone.
      reflectedLight.indirectDiffuse += diffuseColor.rgb * RECIPROCAL_PI * vec3(0.30, 0.35, 0.42)
        * aft * (0.35 + 0.65 * high) * (0.74 + 0.26 * vUp.y) * (1.0 - uNight) * uSunIn;
    }
`;

// A glancing reflection of the lit valley in the canopy and upper skin. Cast from the
// craft's centre to one wall of the wheel and reuse the same blurred skyline as the water.
// No extra scene draw. The cheapest tier leaves this out of both materials.
const CITY = /* glsl */ `
  #if DETAIL > 0
    uniform vec4 uCity;             // craft in the Ring, m, and strength of the reflected light
    uniform mat3 uToRing;           // scene direction to the turning Ring
    uniform sampler2D uCityLine;    // ring-light.js, skylineTexture
    vec3 cityLight(vec3 eye, vec3 n, float rough) {
      vec3 ray = uToRing * transformDirectionByInverseViewMatrix(reflect(-eye, n), viewMatrix);
      float side = ray.y > 0.0 ? 1.0 : -1.0;
      float dist = (${EDGE.toFixed(1)} - side * uCity.y) / max(abs(ray.y), 0.001);
      if (dist <= 0.0 || dist > 2600.0) return vec3(0.0);
      vec2 wall = uCity.xz + dist * ray.xz;
      float h = ${RING.floor.toFixed(1)} - length(wall);
      if (h <= 10.0 || h >= 400.0) return vec3(0.0);
      float blur = min(4.0, 0.4 + 4.0 * rough + dist * 0.0006);
      vec4 city = textureLod(uCityLine, vec2(atan(wall.x, wall.y) / 6.2831853, 0.5), blur);
      vec2 block = side > 0.0 ? city.ba : city.rg;
      float soft = 10.0 + blur * 14.0, top = block.x * 400.0;
      float glow = block.y * smoothstep(10.0, 60.0, h) * (1.0 - smoothstep(top - soft, top + soft, h));
      float glance = 1.0 - clamp(dot(n, eye), 0.0, 1.0);
      return vec3(1.0, 0.62, 0.30) * uCity.w * glow * (0.04 + 0.44 * glance * glance * glance) * (1.0 - smoothstep(1500.0, 2600.0, dist));
    }
  #endif
`;

const LIGHT = /* glsl */ `
  {
    vec3 at = -vViewPosition, own = diffuseColor.rgb * RECIPROCAL_PI, eyeWay = normalize(vViewPosition), mirror = mix(vec3(0.04), diffuseColor.rgb, metalnessFactor);
    if (vZone == 9 || vZone == 8) reflectedLight.indirectDiffuse += own * uCabin;
    reflectedLight.directDiffuse *= uSunIn;
    reflectedLight.directSpecular *= uSunIn;
    for (int i = 0; i < 6; i++) {
      if (uLampColour[i].r + uLampColour[i].b <= 0.0) continue;
      vec3 to = uLamp[i].xyz - at;
      float d2 = dot(to, to), w = uLamp[i].w, away = sqrt(d2 + 1e-4);
      float facing = i < 2 ? max(0.0, dot(normal, to) / away * 0.75 + 0.25) : max(0.0, dot(normal, to) / away);   // a broad source lights a little round the corner
      vec3 light = uLampColour[i] / (d2 + w * w), halfway = normalize(to / away + eyeWay);
      reflectedLight.directDiffuse += own * light * facing;
      float nl = max(dot(normal, to) / away, 0.0), nh = max(dot(normal, halfway), 0.0), a = min(1.0, roughnessFactor * roughnessFactor + 0.02 + 0.5 * w / away), dip = nh * nh * (a * a - 1.0) + 1.0;
      reflectedLight.directSpecular += light * mirror * (nl * min(a * a / (3.1416 * dip * dip), 60.0) * 0.25 / (0.5 * max(nl, 0.05) + 0.2));
    }
    float windward = dot(normal, uFlow) * 0.90 + 0.10;
    if (vZone == 9 || vZone == 8) reflectedLight.indirectDiffuse += own * uFlowColour * 0.16 * smoothstep(0.5, 1.5, vAt.y);   // under the canopy: what its windows let in
    else reflectedLight.directDiffuse += own * uFlowColour * max(windward, 0.0) * max(windward, 0.0);
    // A work light at the shared head pose. Illuminate the real
    // material and gaps. No effect on a distant aircraft or a replay.
    if (uInspection26.w > 0.) {
      vec3 beam=(viewMatrix*vec4(uInspection26.xyz,1.)).xyz-at;
      float r2=dot(beam,beam), angle=max(0.,dot(normal,beam)*inversesqrt(.001+r2));
      float falloff=(1.-smoothstep(12.,36.,r2))/(1.35+r2);
      reflectedLight.directDiffuse += own*vec3(5.7,5.85,6.0)*angle*falloff;
    }
    reflectedLight.indirectDiffuse += own * uFill * (0.6 - 0.4 * vUp.y);
    #if DETAIL > 0
      if (uCity.w > 0.0 && vZone == 1 && vUp.y > 0.0) reflectedLight.indirectSpecular += 0.32 * cityLight(eyeWay, normal, roughnessFactor);
    #endif
    if (vZone == 4) reflectedLight.directDiffuse += own * vec3(1.0, 0.95, 0.86) * uNight * 0.9 * (1.0 - smoothstep(0.6, 5.2, vPaint.y));
  }
`;

// Every corner of the craft has one bone, whole: three.js's skinning, made for skins that stretch, reads four matrices a
// corner from the texture and mixes them. This reads the one.
export function oneBone(vertexShader) {
  let v = replace(vertexShader, '#include <skinbase_vertex>', 'mat4 bone = getBoneMatrix( skinIndex.x );');
  v = replace(v, '#include <skinning_vertex>', 'transformed = ( bone * vec4( transformed, 1.0 ) ).xyz;');
  return v.replace('#include <skinnormal_vertex>', 'objectNormal = mat3( bone ) * objectNormal;');
}

// The Sun's and the sky's light on the craft as a print shows it: the same exposure, colour and scale that earth.js gives
// the ground and the clouds (its print), so that white paint and white cloud in one Sun are as bright as each other.
// What shines by itself, and what the drive and the entry throw on it, come after and are not printed.
const PRINT = /* glsl */ `
  {
    vec3 all = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    float l = dot(all, vec3(0.2126, 0.7152, 0.0722)) * uPrint.x, k = max(l, 1e-5) / uPrint.y;
    float by = uPrint.x * (k < 1.0 ? pow(k, uPrint.z) : min(pow(k, uPrint.w), 2.2));
    vec3 grey = vec3(dot(all, vec3(0.2126, 0.7152, 0.0722)));
    reflectedLight.directDiffuse = max(vec3(0.0), reflectedLight.directDiffuse + 0.22 * (all - grey)) * by;
    reflectedLight.indirectDiffuse *= by;
    reflectedLight.directSpecular = min(reflectedLight.directSpecular * by, vec3(vZone == 1 || vZone == 4 ? 2.2 : 8.0));   // the Sun's glint off white paint shows its colour still
    reflectedLight.indirectSpecular *= by;
  }
`;

const replace = (source, at, by) => {
  if (!source.includes(at)) throw new Error(`three.js's standard material has changed: ${at} is not in it`);
  return source.replace(at, by);
};

// detail: 0 no patterns or relief, 1 both, 2 the smallest things too. Returns { material, uniforms, textures }.
export function craftMaterial(detail) {
  const sheet = marksSheet(detail > 0 ? 1024 : 512);
  const marks = new THREE.DataTexture(sheet.bytes, sheet.width, sheet.height, THREE.RedFormat, THREE.UnsignedByteType);
  marks.magFilter = marks.minFilter = THREE.LinearFilter;
  marks.unpackAlignment = 1;
  marks.needsUpdate = true;
  const blank = new THREE.DataTexture(new Uint8Array([4, 10, 12, 255]), 1, 1);   // the displays, dark, until something draws them
  blank.needsUpdate = true;
  const uniforms = {
    uMarks: { value: marks }, uGlow: { value: new Float32Array(8) }, uGlowTint: { value: Array.from({ length: 8 }, () => new THREE.Vector3(1, 1, 1)) },
    uSkin12:{value:new Float32Array(8)},uWear12:{value:new Float32Array(8)},uBias12:{value:0},
    uHot: { value: new THREE.Vector3(0, 0, 0) }, uLamp: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -1e4, 1)) },
    uLampColour: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, uSunIn: { value: 1 }, uFlow: { value: new THREE.Vector3(0, -1, 0) }, uFlowColour: { value: new THREE.Vector3() },
    uInspection26: { value: new THREE.Vector4(0,0,0,0) },
    uFill: { value: new THREE.Vector3() }, uNight: { value: 0 }, uPrint: { value: new THREE.Vector4(1, 0.17, 0.2, 0.4) }, uSky: { value: 1 }, uSky2: { value: 1 }, uPanel: { value: blank }, uSunAt: { value: new THREE.Vector3(0, 1, 0) }, uCabin: { value: new THREE.Vector3() }, uChar: { value: 0 },
  };
  if (detail > 0) Object.assign(uniforms, {
    uCity: { value: new THREE.Vector4(0, 0, 0, 0) }, uToRing: { value: new THREE.Matrix3() }, uCityLine: { value: null },
  });
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1 });
  m.defines = { ...m.defines, DETAIL: detail };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    let v = replace(oneBone(shader.vertexShader), '#include <common>', `#include <common>\n${VERT_HEAD}`);
    v = replace(v, '#include <begin_vertex>', `#include <begin_vertex>
      vAt = position;
      vUp = normal;
      vPaint = uv;
      vMark = mark;
      vTone = tone.rgb;
      vSurf = surf;
      vZone = int(tone.a + 0.5);`);
    shader.vertexShader = v;
    let f = replace(shader.fragmentShader, '#include <common>', `#include <common>\n${FRAG_HEAD}\n${CITY}`);
    f = replace(f, '#include <map_fragment>', PAINT);
    f = replace(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, 0.05, 1.0);');
    f = replace(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = metal;');
    f = replace(f, '#include <normal_fragment_maps>', RELIEF);
    f = replace(f, '#include <emissivemap_fragment>', SHINE);
    f = replace(f, '#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n  irradiance *= uSky;');
    f = replace(f, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n  #ifdef USE_ENVMAP\n    iblIrradiance *= uSky2;\n    radiance *= uSky2;\n  #endif');
    f = replace(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>\n${CABIN}\n${PRINT}\n${LIGHT}`);
    shader.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `craft-${detail}`;
  return { material: m, uniforms, textures: [marks, blank] };
}

// The windows: tinted, the cabin dim behind them seen square on, a mirror at a glance; what they reflect is printed as
// the rest is, and laid over what is behind.
export function glassMaterial(uniforms) {
  const m = new THREE.MeshStandardMaterial({ color: 0x0a1014, roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, premultipliedAlpha: true });
  m.defines = { ...m.defines, DETAIL: uniforms.uCity ? 1 : 0 };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPrint = uniforms.uPrint;
    if (uniforms.uCity) for (const key of ['uCity', 'uToRing', 'uCityLine']) shader.uniforms[key] = uniforms[key];
    let f = replace(shader.fragmentShader, '#include <common>', `#include <common>\nuniform vec4 uPrint;\n${CITY}`);
    f = replace(f, '#include <opaque_fragment>', `
      float glance = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
      #if DETAIL > 0
        if (uCity.w > 0.0) outgoingLight += cityLight(normalize(vViewPosition), normal, roughnessFactor);
      #endif
      diffuseColor.a = mix(0.55, 0.96, glance);
      gl_FragColor = vec4(outgoingLight, diffuseColor.a);`);
    f = replace(f, '#include <premultiplied_alpha_fragment>', '');
    shader.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'craft-glass';
  return m;
}
