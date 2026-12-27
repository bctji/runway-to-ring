// Canal shuttles in the rotating Ring frame. Rendering and near-field traffic use the same
// poses on the simulation clock. No camera, graphics tier or remembered frame is required. MIT.
import { DT } from './core.js';
import { streetAt } from './city-lanes.js';
import { lotAt } from './city-plan.js';
import { cross, sub, unit } from './frames.js';
import { RF, ROUND, TOP_M, EDGE, along, wrapS, heightAt, waterAt } from './ring-land.js';

const OFFSET = 3.65;
const TURN = Math.PI * OFFSET;
const ROADS = [[4470,5960],[9390,10670],[11100,13160],[15210,16230],[17600,19440],[27320,28780]];
let routes;

function clear(s,side) {
  const lane = streetAt(s,side);
  if (!lane || lane.bankW < 10.2) return false;
  const c = lane.bank;
  return !lotAt(s,c,9) && waterAt(s,c-6) < -1 && waterAt(s,c+6) < -1 && heightAt(s,c)<4 &&
    Math.abs(streetAt(s+3,side).bank-streetAt(s-3,side).bank)<3.7;
}

// Turn back before a plaza fills the available width or the bank narrows.
export function shuttleRoutes() {
  if (routes) return routes;
  routes = [];
  for (const [start,end] of ROADS) for (const side of [-1,1]) {
    let from = null;
    for (let s=start; s<=end+6; s+=6) {
      if (s<end && clear(s,side)) { if (from === null) from = s; continue; }
      if (from !== null && s-from >= 206) {
        const lo=from+12, span=s-from-30, length=2*(span+TURN);
        routes.push({ lo, span, length, side, count:Math.ceil(length/175), speed:side>0 ? 13.3 : 11.8 });
      }
      from = null;
    }
  }
  return routes;
}

// Distance along the loop, in metres of arc, and an offset around a turn.
export function shuttleAt(route, travel) {
  const { lo, span, length, side } = route;
  const u = ((travel%length)+length)%length, leg = span+TURN;
  const back = u >= leg, d = back ? u-leg : u;
  const a = Math.max(0,d-span)/OFFSET;
  const along = Math.min(d,span) + OFFSET*Math.sin(a);
  const s = lo + (back ? span-along : along);
  const c = streetAt(s,side).bank + (back ? 1 : -1)*OFFSET*Math.cos(a);
  return { s, c };
}

// The station point under the body and its present orientation. The chord samples are spatial
// offsets on either side of the model, exactly as drawn through the two hairpins.
export const shuttleTravel = (q, i, t) => q.speed*t + q.length*i/q.count + q.lo;

export function shuttlePosition({s, c}) {
  const r = RF - heightAt(s, c) - 0.12;
  return [r * Math.sin(s/RF), c, r * Math.cos(s/RF)];
}

export function shuttleAxes(q, d, pos) {
  const front = shuttlePosition(shuttleAt(q, d + 2.9));
  const rear = shuttlePosition(shuttleAt(q, d - 2.9));
  const fwd = unit(sub(front, rear));
  const wing = unit(cross(fwd, unit([-pos[0], 0, -pos[2]])));
  return { fwd, wing, up: cross(wing, fwd) };
}

// Three lengthwise slices enclose the full local body, including lights and roof equipment.
// Each half-slice diagonal is hypot(4/3, 1.25, 1.42) < 2.33 m. Slot 0 is the rear, 2 the nose.
const RADIUS = 2.33, HEIGHT = 1.52, SPACING = 8/3;
const BOUND = RADIUS + Math.hypot(HEIGHT, SPACING);
function sphere(pos, axes, slot) {
  const x = (slot - 1) * SPACING, { fwd, up } = axes;
  return [pos[0] + x*fwd[0] + HEIGHT*up[0], pos[1] + x*fwd[1] + HEIGHT*up[1], pos[2] + x*fwd[2] + HEIGHT*up[2]];
}

// s is floor arc from spoke zero, c axial, h inward, t the flight clock in seconds. Each
// visited sphere overlaps reach in physical metres. Its three velocities are backward
// differences of these same coordinates over one simulation tick, including body rotation.
export function nearbyShuttles(s, c, h, t, reach, visit) {
  const limit = reach + BOUND;
  if (!(reach >= 0) || h > TOP_M + limit || Math.abs(c) > EDGE + limit) return 0;
  const r = RF - h, x = r*Math.sin(s/RF), z = r*Math.cos(s/RF);
  // A ball about the observer subtends at most this much floor arc on either side.
  const arc = limit < r ? RF * Math.asin(limit / r) : ROUND / 2;
  const range2 = (reach + RADIUS) ** 2;
  let start = 0, count = 0;
  for (const q of shuttleRoutes()) {
    const base = start;
    start += 3 * q.count;  // IDs stay fixed even when a whole route is out of range.
    if (Math.abs(along(q.lo + q.span/2, s)) > arc + q.span/2 + OFFSET) continue;
    for (let i = 0; i < q.count; i++) {
      const d = shuttleTravel(q, i, t), centre = shuttleAt(q, d);
      if (Math.abs(along(centre.s, s)) > arc || Math.abs(centre.c - c) > limit) continue;
      const pos = shuttlePosition(centre);
      if ((pos[0]-x)**2 + (pos[1]-c)**2 + (pos[2]-z)**2 > limit**2) continue;
      const axes = shuttleAxes(q, d, pos);
      const last = shuttleTravel(q, i, t - DT), prior = shuttlePosition(shuttleAt(q, last));
      const before = shuttleAxes(q, last, prior);
      for (let j = 0; j < 3; j++) {
        const [X, C, Z] = sphere(pos, axes, j);
        if ((X-x)**2 + (C-c)**2 + (Z-z)**2 > range2) continue;
        const [px, pc, pz] = sphere(prior, before, j);
        const S = wrapS(RF * Math.atan2(X, Z)), H = RF - Math.hypot(X, Z);
        const vs = along(S, RF * Math.atan2(px, pz)) / DT;
        visit(base + 3*i + j, S, C, H, vs, (C-pc)/DT, (H-RF+Math.hypot(px, pz))/DT, RADIUS);
        count++;
      }
    }
  }
  return count;
}
