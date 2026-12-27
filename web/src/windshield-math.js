// Web 07. Flight readouts and sightlines, independent of drawing or control. MIT.
import { AUTO, DT, RING, SAS } from './core.js';
import { directionAt } from './fd-hud.js';
import { GOAL, LEG } from './fd-goal.js';
import { RE, add, cross, dot, length, scale, sub, three, unit } from './frames.js';
import { WORLD_CLEAR_M } from './ring-air.js';
import { floorOf, flownInside, goingOver } from './ring-fly.js';
import { inSpace, inertialVelocity } from './view-math.js';

const RAD = Math.PI / 180;
const finite = Number.isFinite;
const bounded = v => Math.max(-1, Math.min(1, v));
const axis = v => v?.length === 3 && v.every(finite) && length(v) > 1e-6;
const pitch = (v, up) => Math.asin(bounded(dot(unit(v), up))) / RAD;
const vector = (a, b, c, x, y, z) => add(add(scale(a, x), scale(b, y)), scale(c, z));

// Local east/north/up, not the departure field's axes (orbit_wind.h).
export const WIND = ['on', 'strength', 'seed', 'east', 'north', 'up', 'speed',
  'from', 'gustE', 'gustN', 'gustU', 'head', 'cross'];

function earthVelocity(s, axes, P, lat, up, wind) {
  const a = s.alpha * RAD, b = s.beta * RAD;
  const v = scale(vector(axes.fwd, axes.right, axes.down,
    Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), s.tas);
  if (!wind?.on || s.alt > 100000) return v;
  const east = directionAt(P, 0, 90, lat);
  return add(v, vector(east, cross(up, east), up, wind.east, wind.north, wind.up));
}

// The velocity symbol, speed, signed climb rate, height and pitch ladder all use
// the same frame. Do not get direction from last frame's ctx.going, the nose,
// the prediction line or a smoothed derivative of camera coordinates.
export function motion({ s, axes, P, core, START }) {
  const d = core.deck, air = core.ringAir;
  const floor = d && air && s.ringRange < WORLD_CLEAR_M && floorOf(s, P);
  // A sweep can cross into the open cylinder above the air layer. At the
  // central hub there is no unique floor normal to draw a ladder against.
  const overFloor = floor && Math.abs(floor.c) <= RING.width/2 && floor.h >= 0 && floor.h < RING.floor-RING.hub;
  const local = floor && (air.inside > .5 || overFloor || flownInside(s, d, air, floor, core.dock?.docked));
  let v, up, height, vertical, frame, heading;
  if (local) {
    up = floor.up;
    v = goingOver(floor, d);
    heading = d.heading;
    height = d.height;
    vertical = d.vertical;
    frame = 'RING';
  } else {
    up = unit(add(P, [0, 0, RE]));
    v = earthVelocity(s, axes, P, START.lat, up, core.windshieldWind);
    const orbital = inSpace(s);
    if (orbital) v = inertialVelocity(v, P, START.lat);
    heading = s.hdg;
    height = s.alt;
    vertical = s.vs;
    frame = orbital ? 'ORBIT' : 'EARTH';
  }
  const speed = length(v);
  // The core withholds alpha and beta below 1 m/s through Earth air.
  const moving = local ? speed > .08 : s.tas > 1 && speed > .25;
  return { frame, up, height, vertical, speed, heading,
    pitch: pitch(axes.fwd, up), path: moving ? pitch(v, up) : null, velocity: moving ? v : null };
}

// Project a direction at infinity. The inverse view rotates site directions
// into the actual camera. Translation drops out. Use this frame's projection
// incl. lens shift and zoom. Differentiate perspective to get projected bank.
export function sight(camera, w, h) {
  const v = camera.matrixWorldInverse.elements, p = camera.projectionMatrix.elements;
  const gaze = [-v[2], v[10], -v[6]];
  function eye(dir) {
    const [x, y, z] = three(dir);
    return [v[0]*x + v[4]*y + v[8]*z, v[1]*x + v[5]*y + v[9]*z, -(v[2]*x + v[6]*y + v[10]*z)];
  }
  function project(dir, right) {
    if (!dir) return null;
    const [x, y, depth] = eye(dir);
    if (!(depth > 1e-6)) return null;
    const px = w * .5 * (1 - p[8] + p[0]*x/depth);
    const py = h * .5 * (1 + p[9] - p[5]*y/depth);
    if (!(px >= 0 && px <= w && py >= 0 && py <= h)) return null;
    let angle = 0;
    if (right) {
      const [u, t, k] = eye(right);
      angle = Math.atan2(-h*p[5]*(t*depth - y*k), w*p[0]*(u*depth - x*k));
    }
    return { x: px, y: py, angle };
  }
  // Tangents to the constant-elevation lines at the azimuth of the gaze.
  function ladder(up) {
    const side = cross(gaze, up);
    if (length(side) < .025) return [];
    const right = unit(side), level = cross(up, right), middle = pitch(gaze, up);
    const out = [];
    for (let i = -85; i <= 85; i += 5) {
      if (Math.abs(i - middle) > 44) continue;
      const at = project(add(scale(level, Math.cos(i*RAD)), scale(up, Math.sin(i*RAD))), right);
      if (at) out.push({ ...at, degrees: i });
    }
    return out;
  }
  return { project, ladder, gaze };
}

// A chase view has no stationary windshield. Keep instruments screen-fixed,
// show the three directions only from behind, and never pin a symbol to the
// tail. Project the craft's extremities before deciding whether a sightline
// falls over the airframe. FOV, the moving chase eye and bank all matter.
const HULL = [[16,0,0],[-16,0,-5],[-16,0,3],[-8,-9,0],[-8,9,0],[6,0,-2.5],[7,0,3]];
export function chaseSight(ctx,lens) {
  const { P, cam, axes, input } = ctx;
  const toCraft = sub(P,cam);
  if (input.look?.dragging || Math.cos(input.look?.az || 0) < Math.cos(.43) ||
      dot(axes.fwd,lens.gaze) < .76 || dot(axes.fwd,unit(toCraft)) < .76) return () => null;
  const hull = HULL.map(([x,y,z]) => lens.project(add(toCraft,vector(axes.fwd,axes.right,axes.down,x,y,z))));
  if (hull.some(p=>!p)) return () => null;
  const xs = hull.map(p=>p.x), ys = hull.map(p=>p.y);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  return (p,r) => p && (p.x+r<left || p.x-r>right || p.y+r<top || p.y-r>bottom) ? p : null;
}

function attitude(ctx, cue) {
  if (axis(cue.fwd)) return { fwd: cue.fwd, right: axis(cue.right) ? cue.right : null };
  const { pitchDeg: p, headingDeg: h, bankDeg: b } = cue;
  if (![p, h, b].every(finite)) return null;
  const { P, START } = ctx;
  const fwd = directionAt(P, p, h, START.lat), level = directionAt(P, 0, h + 90, START.lat);
  return { fwd, right: add(scale(level, Math.cos(b*RAD)), scale(cross(level, fwd), -Math.sin(b*RAD))) };
}

// A route owns the director until it closes. A missing, invalid or old sample
// must never expose a command from a different route underneath it.
export function guidance(ctx, shown) {
  const { s, state, core, direct07: route, padGuide, fdAssist } = ctx;
  const direct = !!route?.active, pad = !direct && !!padGuide?.active;
  const ready = direct ? route.ready : pad && padGuide.ready;
  if (ctx.sonic?.active || s.auto !== AUTO.off || s.crashed || core.guard?.flying ||
      core.dock?.docked || ctx.cityGuard?.active || ctx.cityGuard?.hit || ctx.input.pads?.quiet ||
      state.skipping || (!ready && (state.warp === 0 || state.running === 0)) || !finite(s.t)) return null;
  const stop = direct && route.cue?.stage === 'final' && route.cue.aim?.brake > .5 &&
    route.cue.aim.throttle === 0 && (core.deck?.onDeck || core.deck?.tdVerdict > 0);
  if ((core.deck?.onDeck && !stop) || (direct && (route.j?.fail || route.j?.finished))) return null;
  let aim, ref, source, velocityMode = false, stage, band;
  if (direct || pad) {
    const cue = direct ? route.cue : padGuide.out;
    if (!cue || !finite(cue.t) || s.t < cue.t - .0001 || s.t - cue.t > 2*DT + .0001 ||
        cue.stale || cue.valid === false || (pad && s.sas !== SAS.deck) ||
        (direct && route.j?.phase && cue.stage !== route.j.phase)) return null;
    // A valid rollout still has a throttle and brake command after contact.
    // There is no more in-air attitude or stick target to pursue.
    aim = stop ? { throttle:0 } : cue.aim;
    stage = pad ? 'final' : cue.stage;
    band = cue.band;
    velocityMode = !!cue.velocityMode || pad;
    ref = velocityMode || stop ? null : attitude(ctx, cue);
    source = direct ? 'route' : 'pad';
  } else {
    const o = core.fdo;
    if (!shown || !s.fdOn || !s.fdValid || s.sas === SAS.deck || ctx.onApproach ||
        o?.goal === GOAL.none || o?.leg === LEG.rendezvous || o?.arrived || o?.hold ||
        o?.no || o?.act || o?.reach === 0 || state.warp !== 1) return null;
    ref = attitude(ctx, { pitchDeg: s.fdPitch, headingDeg: s.fdHdg, bankDeg: s.fdBank });
    if (!ref) return null;
    aim = fdAssist?.aim || { throttle: s.fdThrottle };
    source = 'fd';
  }
  const keys = ['pitch', 'roll', 'yaw', 'throttle', 'tx', 'ty', 'tz'];
  if (aim && keys.some(k => aim[k] != null && !finite(aim[k]))) return null;
  const command = {};
  for (const k of keys) if (finite(aim?.[k])) command[k] = bounded(aim[k]);
  if (finite(command.throttle)) command.throttle = Math.max(0, command.throttle);
  const stick = finite(command.roll) && finite(command.pitch);
  if (!ref && !Object.keys(command).length) return null;
  return { source, aim: command, ref, stick, velocityMode, stage, band, stop:!!stop,
    demo:direct && !!route.demo, trim:stage === 'intercept' || stage === 'sweep' };
}

// Show the command submitted to the simulator after the keyboard's fixed
// gains or velocity trim. The next poll can already have reset the raw axes,
// particularly while the demonstration pilot is flying.
export function appliedHand(ctx) {
  const route = ctx.direct07;
  if (route?.active && route.hand && !route.ready && !route.j?.fail && !route.j?.finished)
    return route.hand;
  return ctx.input.hands;
}

export function viewMode(ctx, enabled) {
  const { s, core, state } = ctx;
  if (!enabled || s.auto !== AUTO.off || s.crashed || ctx.front?.first || ctx.xr?.active ||
      ctx.cinema?.playing || ctx.replay?.playing || ctx.autoland?.film?.on || ctx.walk?.v?.on ||
      ctx.cruise?.active || core.guard?.flying || ctx.cityGuard?.active || ctx.cityGuard?.hit ||
      state.skipping || ctx.input.pads?.quiet || ctx.atlas?.box?.open || core.dock?.docked) return null;
  const view = ctx.VIEWS[state.view];
  if (view === 'cockpit') return 'cockpit';
  if (view === 'chase') return 'chase';
  return null;
}
