// Advisory hand cues for the existing v6 director. No writes to the flight, pilot, crew or goal.
// The controller rates, small dead bands and response lead follow Homestead's Core/Director/Lead.cpp.
// Here we have sampled web readouts, not the private pitch/bank demands of the native adapter. MIT.
import { AUTO, DT, SAS } from './core.js';
import { FD_PH as PH, wrap180 } from './fd-hud.js';
import { GOAL, LEG, NO } from './fd-goal.js';
import { LIFT_MS } from './hud.js';
import { RE } from './frames.js';
import { MU } from './map-math.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const limit = (x, max) => clamp(x, -max, max);
const track = (was, want, step) => was + limit(want - was, step);
const percent = (v) => Math.round(Math.abs(v * 100));
const TARGET_RADIUS = RE + 500000;   // core/internal.h H_TARGET
const THRUST = 1.2 * 60000 * 9.80665;   // T_MAX
const RESPONSE = 0.55;   // estimated reaction in seconds, not a delay in the inputs
const SUPPORTED = new Set([PH.roll, PH.rotate, PH.climb, PH.ascent, PH.insert, PH.entry, PH.terminal, PH.approach, PH.flare, PH.rollout]);
export const BAND = { pitch: 0.055, roll: 0.06, yaw: 0.055, throttle: 0.035 };

// The actual insertion gate in orbit_core.cpp (horizontalToGo). Inertial speed squared minus radial
// speed squared gives transverse speed squared. A velocity deficit, not time to a guaranteed orbit.
export function horizontalToGo(s) {
  const r = RE + s.alt, v2 = s.vorb * s.vorb - s.vs * s.vs;
  if (!(r > 0 && v2 >= 0 && s.vorb > 0)) return NaN;
  return (Math.sqrt(MU * TARGET_RADIUS) - r * Math.sqrt(v2)) / ((r + TARGET_RADIUS) * 0.5);
}

// If the lever stays here, how long before we should close it? On the next step driveFollows applies
// 1 - DT/0.4 of the current thrust. Its geometric tail after closing is (0.4 - DT) full-rate seconds.
// Use measured gain along the track. The normal reference burn points 31 degrees below horizontal in
// the final seconds. Compare against the horizontal component. A pilot following the taper will be
// changing the lever, so wait for the 5% floor or a pilot holding more than the taper calls for.
function cutoff(s, hand, need, rate, seconds) {
  const expected = Math.cos(s.pitch * Math.PI / 180) * THRUST / s.mass;
  if (s.fdThrottle > 0.0501 && !(s.fdThrottle < 0.95 && hand.throttle > s.fdThrottle * 1.05)) return null;
  if (!(seconds >= 0.15 && s.prop > 0 && s.throttle >= 0.025 && hand.throttle >= 0.02 && s.mass > 0 &&
        Math.abs(s.alt - 500000) < 12000 && Math.abs(s.vs) < 150 && Math.abs(s.pitch) < 45 &&
        Math.abs(wrap180(s.fdHdg - s.hdg)) < 10 && rate > 0.9 * expected && rate < 1.06 * expected)) return null;
  const t = (need / rate - (0.4 - DT) * s.throttle) / hand.throttle;
  return t <= 2.5 && t >= -1 ? Math.max(0, t) : null;
}

const quiet = (x, width) => Math.sign(x) * Math.max(0, Math.abs(x) - width);
function stick(error, speed, max, held, dead) {
  const predicted = error + (speed - held * max) * RESPONSE;
  return limit(speed / max + quiet(predicted, dead) / (max * (0.74 + 0.62 * RESPONSE)), 1);
}

// Short advice for either a physical controller or the keyboard. The visual bars compare all axes.
function words(out, s, phase) {
  const { hand, aim, secondsToRotate, secondsToCut } = out;
  if (secondsToCut !== null) return out.cutNow ? 'Cut throttle now' : `Cut in ~${secondsToCut.toFixed(1)} s at this setting`;
  if (phase === PH.roll && hand.brake > 0.05) return 'Release brakes to begin the roll';
  if (out.beginRotation) return 'Rotate · pull gently';
  if (secondsToRotate !== null) return `Rotate in ~${secondsToRotate.toFixed(1)} s · ${LIFT_MS} m/s`;
  if ((s.fdGear > 0.5) !== hand.gear && !(s.onGround > 0.5) && phase !== PH.rotate) return s.fdGear > 0.5 ? 'Lower gear' : 'Raise gear';
  if (out.onTarget) return 'On cue · hold steady';
  const axes = ['pitch', 'roll', 'yaw', 'throttle'];
  const score = (k) => Math.abs(aim[k] - hand[k]) / BAND[k];
  const k = axes.reduce((best, next) => score(next) > score(best) ? next : best);
  const v = aim[k];
  if (k === 'throttle') return `Throttle to ${percent(v)}%`;
  if (Math.abs(v) < BAND[k]) return k === 'yaw' ? 'Centre rudder' : k === 'pitch' ? 'Release pitch' : 'Release roll';
  const move = k === 'pitch' ? (v > 0 ? 'Pull' : 'Push') : `${k === 'yaw' ? 'Rudder' : 'Roll'} ${v > 0 ? 'right' : 'left'}`;
  return `${move} · ${percent(v)}%`;
}

export class PilotGuide {
  reset() { this.last = null; this.out = null; return null; }

  sample(s, f, h, { guard, warp = 1, free = false } = {}) {
    const phase = Math.round(s.fdPhase), ground = s.onGround > 0.5, air = ground || s.airLaw > 0.5;
    if (!f || warp !== 1 || free || guard?.flying > 0.5 || s.crashed || s.auto !== AUTO.off ||
        !(s.fdValid > 0.5 && s.fdOn > 0.5) || !SUPPORTED.has(phase) || s.sas === SAS.deck ||
        f.goal === GOAL.none || f.leg === LEG.rendezvous || f.no !== NO.none || f.hold || f.act || f.arrived || f.reach === 0 ||
        ![s.t, s.pitch, s.roll, s.hdg, s.tas, s.alt, s.throttle, s.fdPitch, s.fdBank, s.fdHdg, s.fdThrottle,
          f.goal, f.leg, f.yaw, h.pitch, h.roll, h.yaw, h.throttle].every(Number.isFinite)) return this.reset();
    // Core.read() reuses its objects: copy the fields we keep. Camera frames need not coincide with
    // 50 Hz ticks. No differentiation on a repeat, jump, phase or law change, or a flight restarted.
    const sample = { t: s.t, phase, air, ground, leg: f.leg, goal: f.goal, tas: s.tas, throttle: s.throttle,
      pitch: s.pitch, roll: s.roll, fdPitch: s.fdPitch, fdBank: s.fdBank, fdHdg: s.fdHdg, fdThrottle: s.fdThrottle,
      held: h.throttle, need: phase === PH.insert ? horizontalToGo(s) : NaN };
    const last = this.last, dt = last ? s.t - last.t : 0;
    const same = last && last.phase === phase && last.leg === f.leg && last.goal === f.goal && last.air === air && last.ground === ground;
    if (same && dt === 0) return this.out;
    if (same && dt < 0) return this.reset();
    const connected = same && dt >= DT * 0.5 && dt <= 0.25;
    const old = connected ? this.out : null;
    const blend = connected ? 1 - Math.pow(0.84, dt / DT) : 0;
    const filter = (key, max, angle = true) => {
      if (!connected) return 0;
      const step = sample[key] - last[key];
      return last.rates[key] + blend * (limit((angle ? wrap180(step) : step) / dt, max) - last.rates[key]);
    };
    const rates = sample.rates = {
      fdPitch: filter('fdPitch', 5), fdBank: filter('fdBank', 20), fdHdg: filter('fdHdg', 6),
      fdThrottle: filter('fdThrottle', 0.5, false), pitch: filter('pitch', 12), roll: filter('roll', 45), tas: filter('tas', 26, false),
    };
    sample.age = connected ? last.age + dt : 0;
    this.last = sample;
    const hand = { pitch: h.pitch, roll: h.roll, yaw: h.yaw, throttle: h.throttle, gear: !!h.gear, brake: h.brake ?? 0 };
    const roll = phase === PH.roll && ground;
    let secondsToRotate = null, secondsToCut = null;
    if (roll && connected && sample.age >= 0.15 && hand.brake <= 0.05 && s.throttle > 0.1 &&
        s.tas > last.tas && rates.tas > 1 && s.tas >= 50 && s.tas <= LIFT_MS) {
      const time = (LIFT_MS - s.tas) / rates.tas;
      if (time < 5) secondsToRotate = time;
    }
    if (phase === PH.insert && connected) {
      const rate = (last.need - sample.need) / dt / Math.max(0.01, (s.throttle + last.throttle) * 0.5);
      sample.gain = rate > 0 && rate < 30 ? (last.gain ? last.gain + blend * (rate - last.gain) : rate) : 0;
      // Ignore sub-percent electrical noise while waiting for a steady lever. Use an anchor instead
      // of just the preceding frame so a slow, deliberate sweep still cancels the countdown.
      const steady = Math.abs(hand.throttle - last.held) <= Math.max(0.003, hand.throttle * 0.01);
      if (steady) sample.held = last.held;
      sample.burn = sample.gain && steady ? (last.burn || 0) + dt : 0;
      secondsToCut = cutoff(s, hand, sample.need, sample.gain, sample.burn);
    }
    const beginRotation = (secondsToRotate !== null && secondsToRotate <= RESPONSE) ||
      (phase === PH.rotate && (ground || (s.alt < 8 && guard?.on > 0.5)));
    const cutNow = secondsToCut !== null && secondsToCut <= RESPONSE;
    const fading = phase === PH.insert && hand.throttle < 0.001 && s.throttle > 0.001 && (old?.cutNow || old?.fading);
    // On the wing the command integrates at 12/45 degrees per second. Estimate its lag from the measured
    // attitude rates and airLaw's gains (1.5 pitch, 2 bank), bounding that correction. In space the
    // pilot commands body rates directly. The numbers here are suggested hand positions, never a servo.
    const pitchRate = air ? 12 : 0.25 * 180 / Math.PI, rollRate = air ? 45 : 0.5 * 180 / Math.PI;
    const pitch = wrap180(s.fdPitch - s.pitch) - (air ? limit(rates.pitch / 1.5, 6) : 0);
    const bank = wrap180(s.fdBank - s.roll) - (air ? limit(rates.roll / 2, 16) : 0);
    const aim = {
      pitch: beginRotation ? 0.25 : roll ? 0 : stick(pitch, rates.fdPitch, pitchRate, hand.pitch, 0.3),
      roll: ground ? 0 : stick(bank, rates.fdBank, rollRate, hand.roll, 0.9),
      yaw: air ? limit(f.yaw, 1) : stick(wrap180(s.fdHdg - s.hdg), rates.fdHdg, pitchRate, hand.yaw, 0.38),
      throttle: cutNow || fading || s.fdThrottle <= 0 ? 0 : clamp(s.fdThrottle + rates.fdThrottle * RESPONSE, phase === PH.insert ? 0.05 : 0, 1),
    };
    if (old) {
      if (!roll && !beginRotation) aim.pitch = track(old.aim.pitch, aim.pitch, dt * 2.2);
      aim.roll = track(old.aim.roll, aim.roll, dt * 2.5);
      aim.yaw = track(old.aim.yaw, aim.yaw, dt * 2);
      if (aim.throttle > 0) aim.throttle = track(old.aim.throttle, aim.throttle, dt * 0.62);
    }
    const onTarget = Object.keys(BAND).every((k) => Math.abs(aim[k] - hand[k]) <= BAND[k]);
    const out = { hand, aim, onTarget, secondsToRotate, secondsToCut, beginRotation, cutNow, fading: !!fading };
    out.text = fading ? 'Throttle closed · thrust fading' : words(out, s, phase);
    // The default follows the crew's way, even for a pilot just looking around. Keep that uncluttered.
    // Only an explicit route gets continuous hand targets. Rotation and final cutoff still get their callouts.
    return (this.out = f.goal === GOAL.crew && !beginRotation && secondsToRotate === null && secondsToCut === null ? null : out);
  }
}
