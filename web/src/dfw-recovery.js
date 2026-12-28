// DFW only. Inputs to the same pilot law as the player. Distances in metres. MIT.
import { RE } from './frames.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const floor = (x, y) => -(x * x + y * y) / (2 * RE);

// Drive lag in orbit_core.cpp is 0.4 s, with the first 20 ms of decay before each step.
// Add the residual impulse at current thrust, even if the lever just went to idle. The
// 12 s cap used to lose a fast roll. Over 22–190 m/s the measured stopping distance on
// 17C corresponds to 3.60–4.66 m/s² including drag (33–60 tonnes). Use the slow side,
// a small drag allowance, one step's rise in speed and room ahead of the 11 m sweep.
export function stopRange(s, speed) {
  const mass = Math.max(30000, s.mass);
  const impulse = 0.38 * s.throttle * 706078.8 / mass;
  const v = speed + impulse + 0.45;
  const brake = 3.54 + 0.000015 * Math.min(190, speed) ** 2 * 60000 / mass;
  return v * v / (2 * brake) + 13;
}

// Check projected roll-out, not a continuation at full thrust. A turn can straighten out
// at any instant. Check the tangent too, and allow a little carry as the wheel returns.
export function rollThreat(world, p, v, a, s, braking = false) {
  const speed = Math.hypot(v[0], v[1]);
  if (speed < 0.5) {
    // At rest an alternating pedal must not feed short bursts of full power
    // into the same wall. Velocity is mostly suspension noise here. Check
    // where the drive would restart. A farther stop still allows taxiing away.
    if (!braking) return null;
    const heading = s.hdg * Math.PI / 180;
    const q = [p[0] + 32 * Math.sin(heading), p[1] + 32 * Math.cos(heading), p[2]];
    const hit = world.sweep(p, q, 11);
    return hit && { ...hit, metres: hit.fraction * 32, seconds: Infinity, curved: false };
  }
  // A little beyond the stopping point during a save only. This prevents
  // alternating power and brake while the nose wheel begins to turn.
  const reach = stopRange(s, speed) + (braking ? 35 + speed : 0);
  const ux = v[0] / speed, uy = v[1] / speed;
  const carry = clamp((a[0] * uy - a[1] * ux) * 0.32 / speed, -0.13, 0.13);
  let first = null;
  for (const bend of Math.abs(carry) * reach > 1 ? [0, carry] : [0]) {
    const count = Math.ceil(reach / 300);
    let prev = p;
    for (let i = 0; i < count && (!first || i * reach / count < first.metres); i++) {
      const d = (i + 1) * reach / count, side = bend * d;
      const x = p[0] + d * ux + side * uy, y = p[1] + d * uy - side * ux;
      const next = [x, y, floor(x, y) + 3];
      const fixed = world.sweep(prev, next, 11);
      const t0 = reach * i / count / speed, t1=d/speed;
      let moving=null;
      if(t0<8&&world.trafficSweep){
        const part=Math.min(1,(8-t0)/(t1-t0));
        const last=part===1?next:next.map((x,j)=>prev[j]+part*(x-prev[j]));
        moving=world.trafficSweep(prev,last,11,t0,Math.min(8,t1));
        if(moving&&part!==1)moving={...moving,fraction:moving.fraction*part};
      }
      const hit = moving && (!fixed || moving.fraction<fixed.fraction) ? moving : fixed;
      if (hit) {
        const metres = (i + hit.fraction) * reach / count;
        if (!first || metres < first.metres) first = { ...hit, metres, seconds: metres / speed, curved: !!bend };
        break;
      }
      prev = next;
    }
  }
  return first;
}

// Let a pilot steer away under braking, then take the lever back as soon as the
// projected roll-out clears. A held lever alone must not restart a stopped aircraft.
export function brakeFor(pilot, risk, wasBraking, rolling) {
  const turn = Math.abs(pilot.yaw) > 0.1;
  if (!rolling && pilot.throttle <= 0.04) return null;
  if (!risk && !(wasBraking && !turn && (rolling || pilot.throttle > 0.04))) return null;
  return { ...pilot, throttle: 0, brake: 1, pitch: 0, roll: 0, yaw: turn ? pilot.yaw : 0, tx: 0, ty: 0, tz: 0 };
}

// A deliberate rotation with room to climb is another exit. Do not cut power
// again halfway through the rotation, once it is too late to stop. Supply
// missing pull only if the pilot started that takeoff and the threat remains.
export function takeoff(s, risk, pulling, previous) {
  if (!risk || s.tas < 95 || s.prop <= 0) return false;
  if (previous && risk.metres < stopRange(s, s.tas) * 0.94) return true;
  return pulling && risk.metres > 9 * s.tas + 150;
}
