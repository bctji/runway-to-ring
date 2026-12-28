// A transfer above the atmosphere. Solve the moving receiver's velocity in
// nonrotating hub axes, then return all references in rotating Ring axes. MIT.
import { RING } from './core.js';
import { add, cross, scale, sub } from './frames.js';
import { outward, turnAboutAxis } from './walk-math.js';

const W = RING.spin, omega = [0, W, 0], radius = RING.floor - 600;
const liftTime = 24, transferTime = Math.PI / W, burn = 15;
const gate = (angle, c) => add(scale(outward(angle), radius), [0, c, 0]);
const spin = p => cross(omega, p);

function inertialTransfer(begin, end) {
  const arrive = turnAboutAxis(end, W * transferTime), v0 = spin(begin), v1 = spin(arrive);
  const coast = scale(sub(sub(arrive, begin), scale(add(v0, v1), burn / 2)), 1 / (transferTime - burn));
  const brake = scale(sub(coast, v0), 1 / burn), match = scale(sub(v1, coast), 1 / burn);
  const first = add(begin, scale(add(v0, coast), burn / 2));
  return t => {
    const depart = t < burn, arriveBurn = t > transferTime - burn;
    const dt = depart ? t : arriveBurn ? t - transferTime : t - burn;
    const origin = depart ? begin : arriveBurn ? arrive : first;
    const start = depart ? v0 : arriveBurn ? v1 : coast;
    const jets = depart ? brake : arriveBurn ? match : [0, 0, 0];
    const turn = v => turnAboutAxis(v, -W * t);
    const p = turn(add(origin, add(scale(start, dt), scale(jets, dt * dt / 2))));
    const v = sub(turn(add(start, scale(jets, dt))), spin(p));
    const a = sub(turn(jets), spin(add(scale(v, 2), spin(p))));
    return { p, v, a };
  };
}

// Replace each instantaneous switch by one fifth-order Hermite segment.
// Match position, velocity and acceleration at both ends of that interval.
function rounded(raw, centre, half) {
  const lo = centre - half, hi = centre + half, span = hi - lo;
  const start = raw(lo), end = raw(hi);
  const dp = sub(sub(sub(end.p, start.p), scale(start.v, span)), scale(start.a, span ** 2 / 2));
  const dv = scale(sub(sub(end.v, start.v), scale(start.a, span)), span);
  const da = scale(sub(end.a, start.a), span ** 2);
  const coef = (a, b, c) => add(add(scale(dp, a), scale(dv, b)), scale(da, c));
  const q3 = coef(10, -4, .5), q4 = coef(-15, 7, -1), q5 = coef(6, -3, .5);
  return { lo, hi, sample(t) {
    const dt = t - lo, u = dt / span;
    const poly = (i, j, k) => add(scale(q3, i), add(scale(q4, j * u), scale(q5, k * u * u)));
    return {
      p: add(add(start.p, scale(start.v, dt)), add(scale(start.a, dt * dt / 2), scale(poly(1, 1, 1), u ** 3))),
      v: add(add(start.v, scale(start.a, dt)), scale(poly(3, 4, 5), u ** 2 / span)),
      a: add(start.a, scale(poly(6, 12, 20), u / span ** 2)),
    };
  } };
}

export function fitEconomy(plan, glide) {
  const { start, finish, a0, da } = plan;
  const climb = gate(a0, start[1]), descent = gate(a0 + da, finish[1]);
  const transfer = inertialTransfer(climb, descent);
  const raw = t => {
    if (t >= 0 && t <= transferTime) return transfer(t);
    const rising = t < 0, from = rising ? start : descent, delta = sub(rising ? climb : finish, from);
    const [f, df, ddf] = glide(rising ? t + liftTime : t - transferTime, liftTime);
    return { p: add(from, scale(delta, f)), v: scale(delta, df), a: scale(delta, ddf) };
  };
  const joins = [rounded(raw, 0, 5), rounded(raw, burn, 4),
    rounded(raw, transferTime - burn, 4), rounded(raw, transferTime, 5)];
  plan.mode = 'Economy';
  plan.duration = 2 * liftTime + transferTime;
  plan.path = (_, elapsed) => {
    const t = elapsed - liftTime;
    const section = joins.find(k => t >= k.lo && t <= k.hi);
    const sample = section ? section.sample(t) : raw(t);
    // Lead the gimbals into the transfer and share the remaining turn
    // over the coast. Even at zero jet acceleration the pose stays defined.
    const turn = .4 * glide(t + 17, 21)[0] + .2 * glide(t - 17, transferTime - 34)[0]
      + .4 * glide(t - transferTime + 4, 21)[0];
    sample.align = scale(outward(a0 + da * turn), -1);
    sample.cue = t < joins[0].lo ? 'Climb' : t < joins[1].hi ? 'Brake for coast'
      : t < joins[2].lo ? 'Coast' : t < joins[3].hi ? 'Match the floor' : 'Lower boots';
    return sample;
  };
}
