// Seated XR controls. The session supplies grip poses in the fixed seat frame (+X right, +Y up,
// -Z ahead), and handles triggers and switches. The caller keeps throttle when this returns null.
// There is no head pose or flight state here. MIT.

const RAD = Math.PI / 180;
const PLAY = 0.0025;   // m of slack in the throttle rail
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// A little more travel near centre for small corrections, full authority at the ends.
function axis(value, dead = 0.14, full = 1) {
  if (!Number.isFinite(value) || Math.abs(value) <= dead) return 0;
  const x = Math.min(1, (Math.abs(value) - dead) / (full - dead));
  return Math.sign(value) * x * (0.48 + 0.52 * x * x);
}

function orientation(hand) {
  const p = hand?.pos, q = hand?.quat;
  if (!p || !q || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2])) return null;
  const [x, y, z, w] = q, n = Math.hypot(x, y, z, w);
  return Number.isFinite(n) && n > 1e-6 ? [x / n, y / n, z / n, w / n] : null;
}

// Rotate an upright stick by current * inverse(grab) in seat axes. Its tip moves back on a
// pull, right for right bank. This also works with a tilted grip, or a quaternion sign flip.
function tilt(stick, [i, j, k, r], full, dt) {
  const [a, b, c, d] = stick.grab;
  const x = i * d - r * a - j * c + k * b;
  const y = j * d - r * b - k * a + i * c;
  const z = k * d - r * c - i * b + j * a;
  const w = r * d + i * a + j * b + k * c;
  const up = Math.max(0, 1 - 2 * (x * x + z * z));
  const pitch = axis(Math.atan2(2 * (y * z + w * x), up), 2 * RAD, full);
  const roll = axis(Math.atan2(2 * (x * y - w * z), up), 2 * RAD, full);
  // Smooth wrist tremor on a common time scale at different display rates. Release is immediate.
  const mix = -Math.expm1(-dt / 0.024);
  stick.pitch = pitch === 0 ? 0 : stick.pitch + mix * (pitch - stick.pitch);
  stick.roll = roll === 0 ? 0 : stick.roll + mix * (roll - stick.roll);
}

export class XRHands {
  constructor({ stickDegrees = 28, throttleTravel = 0.20 } = {}) {
    this.full = clamp(Number.isFinite(stickDegrees) ? stickDegrees : 28, 12, 45) * RAD;
    this.travel = clamp(Number.isFinite(throttleTravel) ? throttleTravel : 0.20, 0.08, 0.40);
    this.stick = this.lever = null;
    this.waitL = this.waitR = false;
  }

  reset() {
    this.stick = this.lever = null;
    this.waitL = this.waitR = true;   // after a break, centre each thumb before it commands again
  }

  // One frame. dt in seconds. throttle is the current commanded setting, 0..1. Either hand
  // may be null. Squeezing again anywhere picks up the stick at centre and the lever in place.
  update({ left, right, dt = 1 / 72, throttle, enabled = true, precision = false } = {}) {
    const l = enabled && orientation(left), r = enabled && orientation(right);
    if (!r || !right.squeeze) this.stick = null;
    // Select the throw when grabbing. Pressing or releasing the trigger
    // while tilted cannot jump from a fine command to the full one.
    else if (!this.stick) this.stick = { grab: r, pitch: 0, roll: 0, fine: precision && !!right.trigger };
    else tilt(this.stick, r, this.full, Number.isFinite(dt) && dt >= 0 ? dt : 1 / 72);

    if (!l || !left.squeeze || !Number.isFinite(throttle)) this.lever = null;
    else {
      const z = left.pos[2], at = clamp(throttle, 0, 1);
      if (!this.lever) this.lever = { z, at, moved: false, fine: precision && !!left.trigger };
      const lever = this.lever, push = lever.z - z;
      if (!lever.moved) lever.at = at;  // follow the crew until the pilot actually slides the lever
      const target = lever.at + push / this.travel * (lever.fine ? .2 : 1);
      // A slow slide to a physical stop can end with less than 2.5 mm
      // left to travel. Once moving, accept that last fraction as well.
      const stop = lever.moved && (target <= 1e-9 || target >= 1 - 1e-9);
      if (Math.abs(push) > PLAY || stop) {
        const next = stop ? Number(target > .5) : clamp(target, 0, 1);
        if (next !== lever.at) lever.moved = true;
        lever.at = next;
        lever.z = z;   // let the hand come straight back even after pushing past the stop
      }
    }

    // Thumbsticks work with or without a grip. Raw Y is negative forward. The flight core's
    // positive translation axes point ahead, right and down respectively (as in pads.js).
    const tx = axis(-left?.axes?.[1]), ty = axis(left?.axes?.[0]);
    const yaw = axis(right?.axes?.[0]) * (precision && right?.trigger ? .2 : 1);
    const tz = axis(right?.axes?.[1]);
    if (!l) this.waitL = true;
    else if (!tx && !ty) this.waitL = false;
    if (!r) this.waitR = true;
    else if (!yaw && !tz) this.waitR = false;
    const gain = this.stick?.fine ? .2 : 1;
    return {
      pitch: (this.stick?.pitch ?? 0) * gain, roll: (this.stick?.roll ?? 0) * gain,
      yaw: this.waitR ? 0 : yaw, tx: this.waitL ? 0 : tx, ty: this.waitL ? 0 : ty, tz: this.waitR ? 0 : tz,
      throttle: this.lever?.at ?? null, throttleMoved: this.lever?.moved ?? false,
      gripL: !!this.lever, gripR: !!this.stick,
    };
  }
}
