// shore-level.js — the island the great wave comes to (core/orbit_shore.h), as the page reckons it without a browser: where it lies, and how much
// of the sea's own waves is left about it. The water's shader writes the same sum (SHORE_CALM_GLSL); a test holds both to the core. MIT.

// orbit_shore.h's, and orbit_sea.h's OC_GULF_SHORE_M (at), held equal to them by a test
export const SHORE = { at: 20000, half: 4200, bow: 30000, grid: 10, most: 24, from: -10000, to: 8300, wide: 8300, lightIn: 300, lightAside: 350, harbourIn: 590, harbourAside: 730, harbourLong: 300, harbourWide: 280 };
export const CALM = { in: 800, out: 1200, far: -1000, near: -300, bar: 0.62, edge: 0.9, up: 60, lee: 3000, back: 12000 };
export const SHORE_OUT = ['near', 'ground', 'dry', 'in', 'aside'];

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** m shoreward of the island's bowed waterline, for a place so far along the way to the shore from the platform and so far to the right of it. */
export const inFrom = (along, aside) => along - SHORE.at - (aside * aside) / (2 * SHORE.bow);

/** How much of the sea's waves is left there, 0 to 1 (shore.cpp, shoreCalm). */
export function calmAt(along, aside) {
  const s = inFrom(along, aside), C = CALM;
  if (s <= C.far || s >= C.back) return 1;
  const beside = 1 - smooth(SHORE.half - C.in, SHORE.half + C.out, Math.abs(aside));
  if (beside <= 0) return 1;
  const taken = C.bar * smooth(C.far, C.near, s) + (C.edge - C.bar) * smooth(C.near, 0, s) + (1 - C.edge) * smooth(0, C.up, s);
  return 1 - beside * taken * (1 - smooth(C.lee, C.back, s));
}

const f = (x) => { const t = String(x); return /[.e]/.test(t) ? t : `${t}.0`; };
// The same for a shader: p, a place's along and aside.
export const SHORE_CALM_GLSL = /* glsl */ `
  float shoreCalm(vec2 p) {
    float s = p.x - ${f(SHORE.at)} - p.y * p.y / ${f(2 * SHORE.bow)};
    float beside = 1.0 - smoothstep(${f(SHORE.half - CALM.in)}, ${f(SHORE.half + CALM.out)}, abs(p.y));
    float taken = ${f(CALM.bar)} * smoothstep(${f(CALM.far)}, ${f(CALM.near)}, s) + ${f(+(CALM.edge - CALM.bar).toFixed(6))} * smoothstep(${f(CALM.near)}, 0.0, s) + ${f(+(1 - CALM.edge).toFixed(6))} * smoothstep(0.0, ${f(CALM.up)}, s);
    return 1.0 - beside * taken * (1.0 - smoothstep(${f(CALM.lee)}, ${f(CALM.back)}, s));
  }
`;
