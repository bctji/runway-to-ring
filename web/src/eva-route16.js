// EVA director. All positions and velocities are in the native rotating Ring
// frame. A curve supplies a reference, never a position for the live pilot. MIT.
import { DT, RING } from './core.js';
import { add, dot, length, scale, sub } from './frames.js';
import { outward, spinward, wrapPi } from './walk-math.js';
import { fitEconomy } from './eva-route16-economy.js';

const R = RING.floor, W = RING.spin, PI = Math.PI, VE = 19613;
const SETTLE = 0.18, SINK = 0.28; // match above the patch, then fly into actual support
const upAt = a => scale(outward(a), -1);
const limit = (v, bound) => length(v) > bound ? scale(v, bound / length(v)) : v;
const point = (a, c, h) => add(scale(outward(a), R - h), [0, c, 0]);
const finite3 = v => v?.length === 3 && v.every(Number.isFinite);
const free = ([x,, z], [vx,, vz]) => [W * W * x - 2 * W * vz, 0, W * W * z + 2 * W * vx];

// Zero velocity and acceleration at both ends. Values, first derivatives,
// and second derivatives are evaluated analytically in seconds.
function glide(t, duration) {
  const u = Math.max(0, Math.min(1, t / duration)), q = u * (1 - u);
  return [u ** 3 * (10 + u * (6 * u - 15)), 30 * q * q / duration, 60 * q * (1 - 2 * u) / duration ** 2];
}
function bow(t, duration) {
  const u = t / duration, q = u * (1 - u);
  return [64 * q ** 3, 192 * q * q * (1 - 2 * u) / duration, 384 * q * (1 - 5 * q) / duration ** 2];
}

// The deck masts and the lookout stand up to 24.5 m tall. Clear them
// vertically before translating. Fly the last few metres straight down.
function hop(plan, t) {
  const { start, finish, a0, da, duration, up } = plan;
  const [f, df, ddf] = glide(t - 4.5, duration - 9);
  const rise = glide(t, 7), land = glide(t - duration + 7, 7);
  const climb = scale(upAt(a0), 36), descent = scale(up, -36);
  const delta = sub(sub(finish, start), add(climb, descent));
  const move = (q, k) => add(scale(delta, q), add(scale(climb, rise[k]), scale(descent, land[k])));
  return {
    p: add(start, move(f, 0)), v: move(df, 1), a: move(ddf, 2), align: upAt(a0 + da * f),
    cue: t < 4.5 ? 'Rise clear' : t > duration - 4.5 ? 'Lower boots' : f < .5 ? 'Cross' : 'Brake',
  };
}

// Bend against spin. At closest pass the required jet force points away
// from the axis. Turn continuously toward that force, not local radial up.
function scenic(plan, t) {
  const { start, finish, a0, da, duration } = plan;
  const [f, df, ddf] = glide(t, duration), [b, db, ddb] = bow(t, duration);
  const side = scale(spinward(a0), -900), delta = sub(finish, start);
  const u = t / duration;
  return {
    p: add(start, add(scale(delta, f), scale(side, b))),
    v: add(scale(delta, df), scale(side, db)),
    a: add(scale(delta, ddf), scale(side, ddb)),
    align: upAt(a0 + da * u),
    cue: u < .16 ? 'Climb' : u < .5 ? 'Pass the hub' : u < .84 ? 'Brake for arrival' : 'Match the floor',
  };
}

function reference(plan, t) {
  const { duration, finish, up } = plan;
  if (t < duration) return plan.path(plan, Math.max(0, t));
  const sink = Math.min(SETTLE + .1, SINK * (t - duration));
  return { p: sub(finish, scale(up, sink)), v: scale(up, -SINK), a: [0, 0, 0], align: up, cue: 'Settle' };
}

// Short quadrature over the unperturbed path, kept separate from measured
// jet flow. Carry a reserve for wind, trim and the final landing burn.
function estimate(plan, o) {
  const { mode, duration } = plan, mass = o.mass ?? 142 + o.fuel;
  const n = Math.ceil(duration * 5), dt = duration / n;
  let deltaV = 0, peak = 0, braking = 0;
  const cumulative = new Float64Array(n + 1);
  for (let i = 0; i < n; ++i) {
    const { p, v, a } = reference(plan, (i + .5) * dt);
    const thrust = length(sub(a, free(p, v)));
    deltaV += thrust * dt;
    if ((i + .5) * dt >= duration / 2) braking += thrust * dt;
    cumulative[i + 1] = deltaV;
    peak = Math.max(peak, thrust);
  }
  plan.cumulative = cumulative;
  const fuelKg = -mass * Math.expm1(-deltaV / VE);
  const reserveKg = .35 + fuelKg * .05, eta = duration + 1.3;
  const brakeKg = (mass - fuelKg) * Math.expm1(braking / VE);
  const chargeUsed = (180 * eta + .1 * VE * (fuelKg + reserveKg)) / 1200000;
  return { mode, eta, fuelKg, reserveKg, brakeKg, arrivalKg: o.fuel - fuelKg, deltaV, peak, chargeUsed };
}

export class EvaRoute16 {
  constructor() { this.stop(); }

  stop(reason = '') {
    this.active = false;
    this.reason = reason;
    this.estimate = null;
    this.plan = null;
  }

  start(o, destination, t) {
    this.stop();
    const refuse = why => { this.reason = why; return false; };
    if (!o?.active || o.failed || !(o.supported || o.grounded)) return refuse('Start on firm ground');
    if (o.line > 0 || o.anchor) return refuse('Release the line');
    const { s, c, h = 1 } = destination ?? {};
    if (![s, c, h, t, o.fuel].every(Number.isFinite) || !finite3(o.p) || !finite3(o.v)) return refuse('Unknown landing site');
    const a0 = Math.atan2(o.p[0], o.p[2]), a1 = s / R;
    const turn = wrapPi(a1 - a0), far = Math.abs(turn) > PI / 2;
    const da = far ? PI + wrapPi(turn - PI) : turn;
    const distance = Math.hypot(turn * R, c - o.p[1]);
    if (distance < 1) return refuse('Already here');
    if (Math.abs(c) >= RING.width / 2 || (!far && distance > 800)) return refuse('Outside route corridor');
    if (far && (Math.abs(da - PI) * R > 10.00001 || Math.abs(c - o.p[1]) > 10 || Math.abs(c) < RING.spoke / 2 + 15))
      return refuse('Hop to the launch terrace first');
    const up = upAt(a1), target = point(a1, c, h);
    const duration = far ? 100 : 9 + Math.max(8, Math.sqrt(distance), distance / 14);
    const plan = {
      start: [...o.p], finish: add(target, scale(up, SETTLE)), target, up, a0, da, t, duration,
      mode: far ? 'Scenic' : 'Hop', path: far ? scenic : hop,
    };
    if (far && destination.mode === 'economy') fitEconomy(plan, glide);
    this.estimate = estimate(plan, o);
    const { arrivalKg, reserveKg, eta, peak, chargeUsed } = this.estimate;
    if (arrivalKg < reserveKg) return refuse('Insufficient propellant for landing reserve');
    if (o.air < eta + 5 || o.charge < chargeUsed) return refuse('Check air and charge');
    if (o.maxAccel < peak + 1) return refuse('Insufficient thrust margin');
    this.plan = plan;
    this.active = true;
    return true;
  }

  guide(o, t) {
    const plan = this.plan;
    const end = (cue, done = false) => {
      this.active = false;
      this.reason = done ? '' : cue;
      return { accel: [0, 0, 0], align: plan?.up ?? o?.up, aim: plan?.target ?? o?.p,
        eta: 0, cue, done, failed: !done };
    };
    if (!this.active || !plan) return end(this.reason || 'Director off');
    if (!o?.active || o.failed || !finite3(o.p) || !finite3(o.v) || !Number.isFinite(t)) return end('Flight interrupted');
    if (o.line > 0 || o.anchor) return end('Line connected');
    const onGround = o.supported || o.grounded;
    // A director selection can wait for manual lift. The first command
    // already supplies positive lift if the pilot chose automatic flight.
    if (!onGround) plan.airborne = true;
    else if (!plan.airborne && t >= plan.t) {
      if (o.air < this.estimate.eta + 5 || o.charge < this.estimate.chargeUsed) return end('Check air and charge');
      plan.t = t;
    }
    const elapsed = t - plan.t, remaining = plan.duration - elapsed;
    const range = length(sub(o.p, plan.target));
    if (elapsed < -DT / 2 || remaining < -8) return end('No landing confirmed');
    if (onGround) {
      if (remaining < 2 && range < .65) {
        if (o.grounded) return end('Landed', true);
        return { accel: [0, 0, 0], align: plan.up, aim: plan.target, cue: 'Boots down',
          eta: Math.max(0, (18 - (o.settled || 0)) * DT), done: false, failed: false };
      }
      if (plan.airborne) return end('Unexpected contact');
    }
    if (o.fuel <= 0 || o.charge <= 0) return end('Jets unavailable');

    const ref = reference(plan, elapsed), mid = reference(plan, elapsed + DT / 2);
    const dp = sub(ref.p, o.p), dv = sub(ref.v, o.v);
    const feedback = limit(add(scale(dp, 2.25), scale(dv, 3)), 6);
    const environment = add(free(o.p, o.v), o.drag ?? [0, 0, 0]);
    let net = add(mid.a, feedback);
    if (onGround) {
      net = add(net, scale(ref.align, Math.max(0, .22 - dot(net, ref.align))));
    } else if (remaining <= 0 && range < .12 && dot(o.v, plan.up) > -.38) {
      // Keep the last few cm slightly below hover so contact can take the load.
      net = sub(net, scale(plan.up, Math.max(0, dot(net, plan.up) + .06)));
    }
    const accel = limit(sub(net, environment), Math.max(0, o.maxAccel ?? 20));
    const aim = remaining > 2 ? reference(plan, elapsed + 2).p : plan.target;
    const costs = plan.cumulative, index = Math.max(0, Math.min(costs.length - 1, elapsed / plan.duration * (costs.length - 1)));
    const i = Math.floor(index), fraction = index - i;
    const spent = costs[i] + fraction * (costs[Math.ceil(index)] - costs[i]);
    this.estimate.arrivalKg = o.fuel + (o.mass ?? 142 + o.fuel) * Math.expm1(-(this.estimate.deltaV - spent) / VE);
    return { accel, align: ref.align, aim, cue: ref.cue, eta: Math.max(.36, remaining + 1.3), done: false, failed: false };
  }
}
