// The same packed plots that Earth.Standing.near joins for a low eye. Ask for
// them by aircraft track, never by camera, draw order, or visibility. MIT.
import { RE } from './frames.js';

const HALF = 1609.344 / 2;  // earth-standing.js half-mile tracts
export const TOWNS_REACH = 70000;
const floor = (x, y) => -(x * x + y * y) / (2 * RE);

function addTrees(world, pack, prefix) {
  const { tree } = pack;
  for (let j = 0; j < tree.length; j += 4) {
    const s = tree[j], c = tree[j + 1], w = 1.12 * tree[j + 2], bottom = floor(s, c);
    world.addSite({ id: prefix + j / 4, zone: 'DFW', kind: 'tree', s, c, l: w, w,
      bottom, h: bottom + tree[j + 3], tree: true });
  }
}

function addBoxes(world, pack, prefix, house) {
  const { stand, box } = pack;
  for (let j = 0; j < stand.length; j += 4) {
    const s = stand[j], c = stand[j + 1], bottom = floor(s, c);
    // The house's box includes the roof overhang and peak. Four flat walls
    // with that height are conservative at the eaves. Sheds have flat roofs.
    world.addSite({ id: prefix + j / 4, zone: 'DFW', kind: house ? 'house' : 'shed', s, c,
      l: 2 * box[j] + (house ? 0.9 : 0), w: 2 * box[j + 1] + (house ? 1 : 0),
      angle: -Math.atan2(stand[j + 3], stand[j + 2]), bottom, h: bottom + box[j + 2] + box[j + 3], proxy: true });
  }
}

export class Tracts {
  constructor(standing, world) {
    this.standing = standing;
    this.world = world;
    this.loaded = new Set();
  }

  // Cells are only appended. Rebuild at a tick boundary with the previous
  // attitude reseeded, well inside the 196,608 form / 393,216 link budget.
  full() { return this.world.forms >= 64000 || this.loaded.size >= 420; }

  prepare(p, q, r) {
    const field = this.standing;
    if (!(field.homes > 0 && field.share > 0)) return;
    if (Math.min(p[2] - floor(p[0], p[1]), q[2] - floor(q[0], q[1])) > 20 + r) return;
    // Every home and tree belongs to the tract of its centre. A shed is
    // wholly in its tract. Include the largest overhang across a boundary.
    const margin = r + 16;
    const x0 = Math.floor((Math.min(p[0], q[0]) - margin) / HALF);
    const y0 = Math.floor((Math.min(p[1], q[1]) - margin) / HALF);
    const x1 = Math.floor((Math.max(p[0], q[0]) + margin) / HALF);
    const y1 = Math.floor((Math.max(p[1], q[1]) + margin) / HALF);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) {
      const key = i * 1024 + j;
      if (this.loaded.has(key)) continue;
      this.loaded.add(key);
      const t = field.tract(i, j), id = 'dfw-' + i + '-' + j + '-';
      for (let k = 0; k < t.homes.length; k++) {
        if (t.homes[k]) addBoxes(this.world, t.homes[k], id + 'house-' + k + '-', true);
        if (t.trees[k]) addTrees(this.world, t.trees[k], id + 'tree-' + k + '-');
      }
      addBoxes(this.world, t.sheds, id + 'shed-', false);
    }
  }

  // Reserve the remaining capacity for contact on an exceptionally long
  // prediction. Swept contact itself always loads all intersected plots.
  trafficSweep(p,q,r,t0,t1) {
    return this.world.trafficSweep(p,q,r,t0,t1);
  }

  sweep(p, q, r) {
    if (this.world.forms < 94000 && this.loaded.size < 520) this.prepare(p, q, r);
    return this.world.sweep(p, q, r);
  }
}
