// Hand-flying Pad 2 in deck hold. Read-only. All positions and velocities refer to
// the moving deck, never to the camera or to Earth. See deck.cpp, deckPilot. MIT.
import { RING, AUTO, SAS } from './core.js';
import { DECK_V } from './deck-hud.js';
import { pathHeight, SLOPE } from './autoland-math.js';
import { WHEELS_M } from './autoland-hud.js';
import { gearLabel12 } from './systems12.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const limit = (v, top) => clamp(v, -top, top);
const GAIN = 0.6, ACC = 3, RUN_DOWN = 2, STICK = 10;
const RAD = Math.PI / 180;
export const PAD = 1; // Core pad indices start at zero.

// Neutral on the stick winds the retained speed down at 2 m/s². The speed
// servo lags with gain .6 and saturates at 3 m/s². Integrate in closed form
// with no wind and along one axis. A stop estimate, never a promised stop.
function stop(v, set) {
  const coast = set * Math.abs(set) / (2 * RUN_DOWN);
  const lag = v / GAIN;
  const extra = Math.max(0, Math.abs(v) - Math.max(0, Math.sign(v) * set) - ACC / GAIN);
  const left = Math.max(0, extra - Math.abs(set) / RUN_DOWN * (ACC - RUN_DOWN));
  return coast + lag + Math.sign(v) * ((extra * extra - left * left) / (2 * (ACC - RUN_DOWN)) + left * left / (2 * ACC));
}

function lever(up) {
  return Math.abs(up) < .24 ? .5 : .5 + Math.sign(up) * (.06 + .055 * Math.min(8, Math.abs(up)));
}

export function padContact(d) {
  return d.tdVerdict !== DECK_V.none && d.tdT > 0;
}

export function onCourse(core) {
  const { s, deck: d, ringAir: r } = core;
  return !!d && r?.open > .5 && !s.crashed && !d.onDeck && s.ringRange < 5600 &&
    d.height > 0 && d.height < 470 && d.sectorS > -350 && d.sectorS < 4100 &&
    Math.abs(d.c) < 250 && [d.along,d.across,d.vertical,d.heading,d.setAlong,d.setAcross].every(Number.isFinite);
}

export class PadDirector {
  reset() { this.previous = null; this.down = false; this.stable = 0; }

  sample(core, hands) {
    const { s, deck: d } = core;
    if (!onCourse(core) || padContact(d) || s.auto !== AUTO.off || s.sas !== SAS.deck || core.guard?.flying ||
        ![s.t,s.throttle,hands.pitch,hands.roll,hands.tx,hands.ty,hands.yaw,hands.throttle].every(Number.isFinite)) {
      this.reset(); return null;
    }

    const hand = { pitch: hands.pitch, roll: hands.roll, tx: hands.tx, ty: hands.ty, yaw: hands.yaw,
      gear: !!hands.gear, throttle: hands.throttle };
    const last = this.previous, dt = last ? s.t - last.t : 0;
    const gearState=gearLabel12(core.systems??s.equipment12);
    if (last && dt === 0 && (last.gearState||'')===gearState && (!gearState||last.hand.gear===hand.gear))
      return { ...last, hand };
    if (!last || dt < 0 || dt > .4) this.reset();
    const old = this.previous;
    const arc = d.sectorS, height = Math.max(0, d.height - WHEELS_M), across = d.c;
    const v = -d.along, right = -d.across, scale = 1 - d.height / RING.floor;
    const hdg = d.heading * RAD, ch = -Math.cos(hdg), sh = -Math.sin(hdg);
    const toNose = (along, side) => [ch * along + sh * side, -sh * along + ch * side];

    // SET is the total deck-relative speed command, including stick and trim.
    // Subtract the contribution held through the last step to reveal its memory.
    const x = hand.tx - STICK * hand.pitch, y = hand.ty + STICK * hand.roll;
    const f = -d.setAlong - x * ch + y * sh, r = -d.setAcross - x * sh - y * ch;
    const coast = stop(v, f);
    const short = arc * scale - coast, side = across - stop(right, r);
    const [nose, wing] = toNose(short, side);
    const distance = Math.hypot(arc, across), drift = Math.hypot(v, right);
    // Both axes can end just inside the 1.9 m nudge threshold. The capture
    // circle must include that corner, with room to settle before the 5 m test.
    const captured = distance < 2.8 && drift < .24 && Math.hypot(f,r) < .3;
    this.stable = captured && old ? this.stable + dt : 0;
    const ready=gearState?gearState==='LOCKED':s.gear>.95;
    if (this.stable > .65 && hand.gear && ready) this.down = true;
    if (distance > 4 || drift > .7 || !hand.gear || gearState&&!ready) this.down = false;
    const down = this.down;
    const aim = { pitch: 0, roll: 0, tx: 0, ty: 0, yaw: 0, gear: true, throttle: .5 };
    const speed = Math.min(54, Math.sqrt(3.6 * Math.abs(arc)));
    const [forward, lateral] = toNose(v, right);

    // Ask for a definite push, then enough time with the stick centred for
    // the speed to bleed off. Over the pad a nudge is 1 m/s, with no wind-up.
    const push = (remain, rate, was, long) => {
      const gap = Math.abs(remain), toward = Math.sign(remain) * rate;
      const going = was === Math.sign(remain);
      const room = long ? (going ? 10 : 24) + Math.max(0, toward) * (going ? 1.5 : 3) : (going ? 5 : 16);
      const want = long ? speed : 7;
      if (gap > room && toward < want - (going ? 0 : 4) && toward > -12) return Math.sign(remain);
      return 0;
    };
    const near = Math.abs(arc) < 100 && Math.abs(v) < 17;
    if (!down) {
      aim.pitch = -push(nose, forward, -(old?.aim.pitch || 0), !near);
      if (!aim.pitch && near) aim.roll = push(wing, lateral, old?.aim.roll, false);
      const nudge = (gap, was) => Math.abs(gap) > (was === Math.sign(gap) ? .7 : 1.9) ? Math.sign(gap) : 0;
      if (near && !aim.pitch && !aim.roll && Math.abs(forward) < 8) aim.tx = nudge(nose, old?.aim.tx);
      if (!aim.roll && Math.abs(lateral) < 6) aim.ty = nudge(near ? wing : side, old?.aim.ty);
    }

    const glide = d.height - pathHeight(arc);
    const sink = down ? clamp(.15 * height + .25, .25, 8) :
      near ? (d.height < 11 && distance > 3 ? -1.6 : 0) :
      clamp(SLOPE * (arc > 0 ? v : 0) / scale + .13 * glide, -4, 8);
    aim.throttle = down ? 0 : Math.round(lever(-sink) * 100) / 100;
    const phase = down ? 'Touchdown' : near ? 'Capture' : arc < 850 ? 'Brake' : 'Approach';
    return this.previous = { t:s.t, phase, hand, aim, arc, height, across, drift, v, right, speed, glide,
      sink, actualSink:-d.vertical, short, side, distance, captured, down, thrust:s.throttle,
      ...(gearState?{gearState}:{}) };
  }
}
