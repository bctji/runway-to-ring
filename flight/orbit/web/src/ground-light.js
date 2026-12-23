// The walk's light: what a person on the Ring's floor sees by. The Sun's and the Earth's true ways in the turning
// frame come from the core's readouts; how they get into the band is ring-light.js's, the same as for the land seen
// from the air; what is added here is what an eye needs from close to: the shadows near things throw, the light the
// lit land overhead sends down, and how the eye settles to it all. MIT.

import * as THREE from 'three';
import { RING } from './core.js';
import { sunOver } from './ring-light.js';

// Where in the picture the sky can be seen, in the open world, as walk-math.js's skyWindow has it for the roofed one:
// a coarse grid of rays from the eye (the Ring's frame) and the box of those that get out over a rim wall's top.
export function openSkyWindow(eye, axes, fovDeg, aspect, nx = 16, ny = 10) {
  const ty = Math.tan((fovDeg * Math.PI) / 360), tx = ty * aspect;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const u = (i / nx) * 2 - 1, v = (j / ny) * 2 - 1, d = [0, 1, 2].map((k) => axes.fwd[k] + axes.right[k] * u * tx + axes.up[k] * v * ty), n = Math.hypot(...d);
    if (!skySeen(eye, d.map((x) => x / n))) continue;
    x0 = Math.min(x0, i - 1); x1 = Math.max(x1, i + 1); y0 = Math.min(y0, j - 1); y1 = Math.max(y1, j + 1);
  }
  if (x1 < x0) return null;
  return { x0: Math.max(0, x0 / nx), x1: Math.min(1, x1 / nx), y0: Math.max(0, y0 / ny), y1: Math.min(1, y1 / ny) };
}
export const skySeen = (p, d) => Math.abs(d[1]) > 1e-4 && sunOver(p, d) > 0;

export function walkLights(scene) {   // three.js's own lights, for the Ring's structure overhead, which ring.js draws with its materials
  const sun = new THREE.DirectionalLight(0xffffff, 3.2), sky = new THREE.HemisphereLight(0x9fb4d8, 0x5a5a50, 0.25);
  scene.add(sun, sun.target, sky);
  return { sun, sky };
}

export { RING };
