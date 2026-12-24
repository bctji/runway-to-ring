// sea-level.js — the Gulf as the page reckons it, without a browser: where it is, the numbers the core gives of it (orbit_sea.h), and
// the water's height worked out from the very waves the core is solid at. The shader (sea-water.js) writes the same sums; the tests
// hold both to the core. MIT.

import { RE, add, cross, dot, scale, siteAxes, sub, unit } from './frames.js';

// orbit_sea.h's, held equal to it by a test
export const GULF = { lat: 28.79, lon: -94.53, shoreDeg: 320, shoreM: 60000, depth: 150 };
export const SEA_OUT = ['near', 'height', 'over', 'x', 'y', 'most'];
export const SEA_WAVES = 14, WAVE = { east: 0, north: 1, tall: 2, turns: 3, phase: 4, fields: 5 };
// where the waves are whole and where they are gone (sea.cpp, share): m from the platform; on the way to the shore; east of it; north
export const REACH = { full: 300000, gone: 450000, shoal: 40000, shore: 59500, west: -270000, westFull: -215000, north: 75000, northFull: 40000 };

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const way = (GULF.shoreDeg * Math.PI) / 180;
export const TO_SHORE = [Math.sin(way), Math.cos(way)];

// The Gulf's level: its axes, Earth-fixed, and a place's m east and north on it.
export const LEVEL = siteAxes(GULF.lat, GULF.lon);
export function onLevel(ecef) { const u = unit(ecef); return [RE * dot(u, LEVEL.east), RE * dot(u, LEVEL.north)]; }

/** A site-frame point, Earth-fixed from the Earth's middle; site: siteAxes of the start. */
export function ecefOf(p, site) { return add(add(scale(site.east, p[0]), scale(site.north, p[1])), scale(site.up, p[2] + RE)); }
/** An Earth-fixed direction in the site's axes. */
export function toSite(v, site) { return [dot(v, site.east), dot(v, site.north), dot(v, site.up)]; }

/** How much of the waves there is at a place on the Gulf's level, 0 to 1. */
export function shareAt(x, y) {
  const off = Math.hypot(x, y), to = x * TO_SHORE[0] + y * TO_SHORE[1], R = REACH;
  if (off >= R.gone || x <= R.west || y >= R.north || to >= R.shore) return 0;
  return (1 - smooth(R.full, R.gone, off)) * (1 - smooth(R.shoal, R.shore, to)) * smooth(R.west, R.westFull, x) * (1 - smooth(R.northFull, R.north, y));
}

// A wave stands up in the mesh where a step from corner to corner is no more of its turn than the first of these, rad, and not at all past the second.
export const CARRIED = [1.2, 2.6];

/**
 * The water's height at a place on the Gulf's level and a time, m: waves is the core's block (oc_sea_waves_out). apart: as a mesh
 * whose corners stand so far apart draws it, m.
 */
export function heightAt(waves, x, y, t, apart = 0) {
  const much = shareAt(x, y);
  if (much <= 0) return 0;
  let c = 0, s = 0, ck = 0, sk = 0;
  for (let i = 0; i < waves.length; i += WAVE.fields) {
    const kx = waves[i], ky = waves[i + 1], k = Math.hypot(kx, ky), a = waves[i + 2] * (1 - smooth(CARRIED[0], CARRIED[1], k * apart)), at = kx * x + ky * y - waves[i + 3] * t + waves[i + 4], ac = a * Math.cos(at), as = a * Math.sin(at);
    c += ac; s += as; ck += k * ac; sk += k * as;
  }
  return much * (c + 0.5 * much * (c * ck - s * sk));
}

/**
 * The level's frame at the eye, for a mesh laid out round the point under it: up, and two level ways, site axes; what a step along
 * each is on the Gulf's level (the columns of a 2 by 2); the eye's own place there; and its height. cam: the eye, site frame.
 */
export function frameAt(cam, site) {
  const e = ecefOf(cam, site), up = unit(e), n = Math.sqrt(dot(e, e));
  const one = unit(sub(LEVEL.east, scale(up, dot(LEVEL.east, up)))), two = cross(up, one);
  return {
    up: toSite(up, site), one: toSite(one, site), two: toSite(two, site), high: n - RE,
    turn: [dot(one, LEVEL.east), dot(one, LEVEL.north), dot(two, LEVEL.east), dot(two, LEVEL.north)],
    at: onLevel(e),
  };
}

/**
 * The fan of rings the water is drawn on (sea-water.js): its first ring and its last, m, for an eye so high; how far out ring j of `out` lies;
 * and how far apart its corners stand there, half: the fan's half width, rad.
 */
export const FANS = { low: [96, 180], medium: [192, 320], high: [256, 448], ultra: [384, 640] };   // by tier: its steps, round and out
export function fanFor(high) { const h = Math.max(1, high); return [Math.max(0.4, 0.06 * h), Math.min(60000, 1.12 * Math.sqrt(2 * RE * h) + 6000)]; }
export function ringAt(j, out, [first, last]) { return first * (last / first) ** (j / out); }
export function apartAt(r, [first, last], half, around, out) { return r * Math.max(Math.log(last / first) / out, (2 * half) / around); }

/** The waves as the shader takes them: the way each goes, how tall it is, and its phase under the eye now, worked out in doubles. */
export function phasesAt(waves, at, t, out) {
  const n = waves.length / WAVE.fields, turn = 2 * Math.PI;
  for (let i = 0; i < n; i++) {
    const w = i * WAVE.fields, p = waves[w] * at[0] + waves[w + 1] * at[1] - waves[w + 3] * t + waves[w + 4];
    out[i * 4] = waves[w]; out[i * 4 + 1] = waves[w + 1]; out[i * 4 + 2] = waves[w + 2]; out[i * 4 + 3] = p - turn * Math.floor(p / turn);
  }
  return out;
}

// The small waves, which are paint: shorter than any the core has, each some four fifths of the last's length, fanned out either side of the
// wind, all of the same steepness, as a wind's short waves are; in the core's layout. Not solid, so no mesh stands up by them.
export function ripples(n = 14, longest = 26, wind = 340, steep = 0.05, seed = 0.618034) {
  const out = new Float64Array(n * WAVE.fields);
  for (let i = 0; i < n; i++) {
    const k = (2 * Math.PI) / (longest * 0.803 ** i), fan = ((i * seed * 2.3) % 1) * 2 - 1, a = ((wind + 62 * fan * (0.55 + (0.45 * i) / n)) * Math.PI) / 180;
    out.set([k * Math.sin(a), k * Math.cos(a), steep / k, Math.sqrt(9.80665 * k), 2 * Math.PI * ((i * seed + 0.17) % 1)], i * WAVE.fields);
  }
  return out;
}
