// The powered suit belongs to WalkCore's module. Readouts are immutable
// snapshots by convention so a previous pose can be used for a sweep. MIT.
export class EvaCore16 {
  constructor(wc) {
    this.wc = wc;
    this.m = wc.m;
    for (const name of ['arm', 'stow', 'input', 'out', 'block', 'solid']) {
      if (typeof this.m['_oc_eva_' + name] !== 'function') throw new Error('Rebuild the walk core with EVA 16');
    }
    this.law = 0;
    this.read();
  }

  arm(heading = this.wc.o.heading, law = 0) {
    const ok = !!this.m._oc_eva_arm(heading, law);
    if (ok) this.law = law;
    this.read();
    return ok;
  }

  stow() {
    const ok = !!this.m._oc_eva_stow();
    this.read();
    return ok;
  }

  solid(x, y, z, radius) { return this.m._oc_eva_solid(x, y, z, radius); }

  input(cmd = {}) {
    const p = this.m._oc_eva_input() / 8, a = this.m.HEAPF64;
    const axis = x => Number.isFinite(x) ? Math.min(1, Math.max(-1, x)) : 0;
    const vec = (i, v) => {
      const have = v?.length === 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
      a[p+i] = +have;
      for (let j = 0; j < 3; ++j) a[p+i+1+j] = have ? v[j] : 0;
    };
    if ([0, 1, 2].includes(cmd.law)) this.law = cmd.law;
    a.set([axis(cmd.forward), axis(cmd.side), axis(cmd.lift), axis(cmd.yaw), axis(cmd.pitch),
      axis(cmd.roll), +!!cmd.brake, this.law, +(cmd.protect !== false && cmd.protect !== 0)], p);
    vec(9, cmd.anchor);
    a[p+13] = +!!cmd.cut;
    a[p+14] = axis(cmd.reel);
    vec(15, cmd.accel);
    vec(19, cmd.align);
    a[p+23] = +!!cmd.snag;
  }

  step(cmd) {
    if (cmd !== undefined) this.input(cmd);
    if (this.o.active) this.m._oc_walk_step(1);
    return this.read();
  }

  block(fraction) {
    const ok = !!this.m._oc_eva_block(fraction);
    this.read();
    return ok;
  }

  read() {
    this.wc.read();
    const p = this.m._oc_eva_out() / 8, a = this.m.HEAPF64;
    const n = i => a[p+i], v = i => [n(i), n(i+1), n(i+2)];
    this.o = {
      active: !!n(0), grounded: !!n(1), failed: !!n(2), p: v(3), v: v(6), fwd: v(9),
      up: v(12), right: v(15), eye: v(18), h: n(21), s: n(22), c: n(23), fuel: n(24),
      air: n(25), charge: n(26), pressure: n(27), line: n(28), tension: n(29),
      anchor: n(28) ? v(30) : null, thrust: n(33), heat: n(34), guard: !!n(35),
      drag: v(36), wind: v(39), maxAccel: n(42), supportH: n(43), supported: !!n(44),
      settled: n(45), mass: n(46), omega: v(47), harness: v(50), canArm: !!n(53), canStow: !!n(54),
      hit: n(55), hitFraction: n(56), jets: v(57), q: [...v(60), n(63)], // FRD to Ring, xyzw
      gas: n(64), scrubber: n(65), suitPa: n(66), winchW: n(67), broken: !!n(68),
      snag: !!n(69), limited: !!n(70), impact: n(71),
    };
    return this.o;
  }
}
