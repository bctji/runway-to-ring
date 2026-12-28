// KDFW's standing obstacles in the native flat spatial index. Site coordinates are east,
// north and up. The visual belt, low suburbs and flight/web airport are imported here. Downtown
// towers, Earth, mountains and the rest of the aircraft's envelope remain v6's. MIT.
import * as THREE from 'three';
import {skylineSites15} from './skyline15-plan.js';
import KDFW from '../../vendor/flight-web/data/kdfw.json' with { type: 'json' };
import { layoutBuildings, validateAirport } from '../../vendor/flight-web/src/airport-layout.js';
import { origin } from '../../vendor/flight-web/src/scene-math.js';
import { AUTO, DT, START } from './core.js';
import { RE, add, scale, sub } from './frames.js';
import { makeAirspace } from './airspace.js';
import { brakeFor, rollThreat, takeoff } from './dfw-recovery.js';
import { TOWNS_REACH, Tracts } from './dfw-recovery-tracts.js';

const zone = 'DFW';
const ground = (x, y) => -(x * x + y * y) / (2 * RE);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const BASE = 45000;   // includes the distant skyline on all visual tiers
const position = (s) => [s.siteE, s.siteN, s.siteU];
const current = (standing, name) => standing.group.children.find((o) => o.name === name)?.geometry;

let terminalSites;
export function airportSites() {
  if (terminalSites) return terminalSites;
  const buildings = layoutBuildings(validateAirport(KDFW), origin(START.lat, START.lon));
  const list = [];
  // Triangles use the same dimensions, faces and floor plan as flight/web/src/airport.js:107.
  // Keep the concave ramps open. Bounds alone would fill the gaps between terminal wings.
  function surface(kind, name, geometries) {
    const vertices = [];
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (const geometry of geometries) {
      const at = geometry.attributes.position;
      for (let i = 0; i < (geometry.index?.count ?? at.count); i++) {
        const k = geometry.index ? geometry.index.getX(i) : i;
        const x = at.getX(k), y = at.getY(k), z = at.getZ(k);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        vertices.push(x, y, z);
      }
      geometry.dispose();
    }
    list.push({ id: 'dfw-' + kind + '-' + name, kind, zone, s: (x0 + x1) / 2, c: (y0 + y1) / 2,
      l: x1 - x0, w: y1 - y0, bottom: z0, h: z1, proxy: false, triangles: new Float32Array(vertices) });
  }
  for (const t of buildings.terminals) {
    const shape = new THREE.Shape(t.points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const base = ground(...t.centre);
    surface('terminal', t.name, [new THREE.ExtrudeGeometry(shape, { depth: t.height, bevelEnabled: false }).translate(0, 0, base)]);
  }
  for (const { name, x, z, height } of buildings.towers) {
    const drum = (a, b, h, at) => new THREE.CylinderGeometry(a, b, h, 12).rotateX(Math.PI / 2).translate(x, -z, at + ground(x, z));
    surface('tower', name, [drum(5, 7, height, height / 2), drum(10, 7.5, 7, height + 3.5), drum(11, 11, 1.2, height + 7.6)]);
  }
  return (terminalSites = list);
}

// Read the renderer's packed layout once, including the same noise block and tree count. No
// camera-dependent visibility or billboard orientation, and no second procedural town generator.
export function dfwSites(standing) {
  const sites = [...airportSites(), ...skylineSites15()];
  const belt = current(standing, 'belt'), sheds = current(standing, 'sheds');
  const tree = belt?.attributes.tree.array;
  for (let j = 0; tree && j < tree.length; j += 4) {
    const s = tree[j], c = tree[j + 1], w = 1.12 * tree[j + 2], bottom = ground(s, c);
    sites.push({ id: 'dfw-tree-' + j / 4, zone, kind: 'tree', s, c, l: w, w, bottom, h: bottom + tree[j + 3], tree: true });
  }
  const stand = sheds?.attributes.stand.array, box = sheds?.attributes.box.array;
  for (let j = 0; stand && j < stand.length; j += 4) {
    const s = stand[j], c = stand[j + 1], bottom = ground(s, c);
    sites.push({ id: 'dfw-shed-' + j / 4, zone, kind: 'shed', s, c, l: 2 * box[j], w: 2 * box[j + 1],
      angle: -Math.atan2(stand[j + 3], stand[j + 2]), bottom, h: bottom + box[j + 2], proxy: true });
  }
  return sites;
}

// Flight data only. Test a straight path and a second path curving at the measured acceleration
// for two seconds, then following that tangent. Never infer the motion from where the pilot looks.
export function dfwThreat(world, p, v, a, onGround, s, braking, pilot) {
  if (onGround) return rollThreat(world, p, v, a, s ?? { mass: 60000, throttle: 0 }, braking);
  const speed = Math.hypot(v[0], v[1]);
  if (speed < 0.5 && v[2] > -0.5) return null;
  const horizon = 4.5;
  const count = Math.max(6, Math.min(22, Math.ceil(speed * horizon / 85)));
  const dt = horizon / count;
  // A level craft needs lateral wing room, but its belly lies much closer to
  // the centre. Raise the swept centre for a level roof pass, removing that
  // allowance as the tail or a wing comes down. Contact still uses the hull.
  const level = s && s.vs >= -0.25 && a[2] > -0.2 && pilot?.pitch >= 0;
  const up = level ? Math.max(0, 6 - 18 * Math.abs(Math.sin(s.pitch * Math.PI / 180)) -
    9 * Math.abs(Math.sin(s.roll * Math.PI / 180))) : 0;
  let first = null;
  for (let branch = 0; branch < 2; branch++) {
    let prev = [p[0], p[1], p[2] + up];
    for (let i = 0; i < count && (!first || i * dt < first.seconds); i++) {
      const t = dt * (i + 1), bend = branch ? (t < 2 ? 0.5 * t * t : 2 * (t - 1)) : 0;
      const q = [p[0] + v[0] * t + a[0] * bend, p[1] + v[1] * t + a[1] * bend, p[2] + up + v[2] * t + a[2] * bend];
      // The long-range traffic layer also runs above the local ground
      // guard. Preserve the existing low-level control handoff for sheds
      // and trees, with separate protection for the high city approaches.
      const fixed = s?.alt>=210 && Math.hypot(p[0],p[1])<18000 ? null : world.sweep(prev, q, 11);
      const live = world.trafficSweep?.(prev, q, 11, t-dt, t);
      const hit = live && (!fixed || live.fraction<fixed.fraction) ? live : fixed;
      if (hit) {
        const seconds = (i + hit.fraction) * dt;
        if (!first || seconds < first.seconds) first = { ...hit, seconds, curved: !!branch };
        break;
      }
      prev = q;
    }
  }
  return first;
}

function climb(core, pilot, risk) {
  const { s } = core;
  const h = { ...pilot, tx: 0, ty: 0, tz: 0, yaw: 0 };
  if (core.hover?.on > 0.5) return { ...h, throttle: 0.95, pitch: 0, roll: 0 };
  h.roll = clamp(-s.roll / 27, -1, 1);
  // In slow flight much of the original 14° target is already used just to
  // stay level. Ask for more lift at the same intervention time.
  const slow = ['tower','landmark'].includes(risk?.object) ? clamp((180 - s.tas) / 40, 0, 1) : 0;
  h.pitch = clamp((14 + 10 * slow - s.pitch) / 15 - s.vs / 80, -0.25, Math.abs(s.roll) > 60 ? 0.12 : 0.65 + 0.35 * slow);
  h.throttle = Math.max(0.85, pilot.throttle);
  h.brake = 0;
  return h;
}

export class DfwGuard {
  constructor(standing, { plain = false, traffic = null } = {}) {
    this.traffic = traffic;
    this.standing = standing;
    this.plain = plain;
    this.reset();
  }

  reset() {
    this.last = this.risk = null;
    this.followed=false;
    this.braking = false;
    this.rotation = 0;
    this.departure = false;
    this.until = -1;
    this.world?.reset();
  }

  // Most flights never approach the airport. Do not build a second index for those sessions.
  ready() {
    const belt = current(this.standing, 'belt');
    if (!this.world || this.belt !== belt) {
      this.belt = belt;
      this.sites = dfwSites(this.standing);
      this.rebuild();
    }
    return this.world;
  }

  rebuild() {
    this.world = makeAirspace({ flat: true, traffic:this.traffic, sites: this.sites, landscape: false, plain: this.plain });
    this.tracts = new Tracts(this.standing, this.world);
    // The contact engine keeps the previous hull offsets. Recreate them at
    // a quality change or a cache rollover without moving the aircraft.
    if (this.last) this.world.contact({ s: this.last.attitude }, this.last.p, null);
  }

  near(s, n = 0) {
    const time = n * DT, travel = time * (s.tas + 100 + 40 * time);
    const reach = this.standing.homes > 0 && this.standing.share > 0 ? TOWNS_REACH : BASE;
    const h = Math.hypot(s.siteE,s.siteN)<25000+travel && this.traffic?1600:420;
    return s.alt < h + travel && Math.abs(s.siteU - ground(s.siteE, s.siteN)) < h+50 + travel &&
      Math.hypot(s.siteE, s.siteN) < reach + travel;
  }

  camera(s, pose, p) {
    if (!this.near(s)) return pose;
    const hit = this.ready().sweep(p, pose.eye, 2);
    if (!hit) return pose;
    const span = sub(pose.eye, p);
    return { ...pose, eye: add(p, scale(span, Math.max(0, hit.fraction - 0.5 / Math.max(1, Math.hypot(...span))))) };
  }

  observe(city, core) {
    const s = core.s, p = position(s), prev = this.last, continuous = prev && Math.abs(s.t - prev.t - DT) < 1e-6;
    const v = continuous ? scale(sub(p, prev.p), 1 / DT) : null;
    const a = v && prev.v ? v.map((x, j) => prev.a[j] + 0.1 * (clamp((x - prev.v[j]) / DT, -32, 32) - prev.a[j])) : [0, 0, 0];
    if (this.tracts.full()) this.rebuild();
    this.tracts.prepare(continuous ? prev.p : p, p, 22);
    const { qw, qx, qy, qz, gear } = s;
    this.last = { p, v, a, t: s.t, attitude: { qw, qx, qy, qz, gear } };
    const hit = this.world.contact(core, p, continuous ? prev.p : null);
    if (hit) city.stop(s, hit, continuous ? 'sweep' : 'contact');
  }

  step(city, core, pilot, n) {
    const s = core.s;
    this.ready();
    city.prev = city.avoid = null;
    if (!this.last || this.last.t !== s.t) this.observe(city, core);
    for (let i = 0; i < n && !city.hit && !s.crashed; i++) {
      if (!this.near(s, n - i)) {
        city.active = this.braking = false;
        city.message = '';
        this.until = -1;
        this.risk = null;
        core.controls(pilot);
        core.step(n - i);
        break;
      }
      const { p, v, a } = this.last, ground = s.onGround > 0.5;
      const rolling = v && Math.hypot(v[0], v[1]) > 0.5;
      const enabled = core.guard?.on > 0.5 && !core.guard.flying && s.auto === AUTO.off;
      this.risk = enabled && v ? dfwThreat(this.tracts, p, v, a, ground, s, this.braking, pilot) : null;
      // Rapidly opposing inputs are not a takeoff request. Require 0.16 s
      // of pull before returning full power into a hazard on that basis.
      const pull = pilot.pitch > 0.6 && Math.abs(pilot.yaw) < 0.3 && Math.abs(pilot.roll) < 0.5 &&
        pilot.throttle > 0.75 && !pilot.brake;
      this.rotation = enabled && ground && pull ? this.rotation + DT : 0;
      if (!enabled || s.alt > 6) this.departure = false;
      else if (ground) this.departure = takeoff(s, this.risk, this.rotation >= 0.16, this.departure);
      const assist = ground && this.departure && !pull;
      if(this.followed && !this.risk)this.braking=false;
      this.followed=this.risk?.zone==='traffic';
      const brake = enabled && ground && !this.departure ? brakeFor(pilot, this.risk, this.braking, rolling) : null;
      this.braking = !!brake;
      if (!enabled || ground) this.until = -1;
      else if (this.risk) this.until = s.t + (pilot.pitch < -0.05 || ['tower','landmark'].includes(this.risk.object) ? 0.7 : 0.25);
      else if (pilot.pitch > 0.4 && s.vs > 0 && Math.abs(s.roll) < 30) this.until = -1;
      const flying = this.until > s.t || this.braking || assist;
      if (flying && !city.active) city.takes++;
      city.active = flying;
      city.message = !flying ? '' : !ground || assist ? 'Airport guard · climbing clear' :
        rolling ? 'Airport guard · braking' : 'Airport guard · release throttle';
      core.controls(brake ?? (flying ? climb(core, pilot, this.risk) : pilot));
      core.step(1);
      if(city.active && this.followed) city.message='Traffic · '+(this.braking?'holding short':'climbing clear');
      this.observe(city, core);
    }
    return s;
  }
}
