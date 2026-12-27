// First Light training cues. The only inputs are the flight and job readouts.
// No steering, time changes or score adjustments. MIT.
import { fmtDistance } from './hud.js';

export function outsidePass(q, nearest) {
  if (q.ask !== 'pass' || !(nearest > q.within) || nearest >= 1e8) return '';
  const outside = Math.ceil(nearest - q.within);
  return `Closest pass · ${fmtDistance(outside)} outside`;
}

const wrap = (angle) => ((angle % 360) + 540) % 360 - 180;

// Key taps on desktop, the equivalent stick motion for touch and a physical controller.
// The tower pass is a 3D sphere in the core's site frame, not a horizontal distance.
export function firstLightGuide(q, s, hands, nearest, stick) {
  if (!q || s.onGround > 0.5 || !['pass', 'up'].includes(q.ask)) return null;
  const pull = stick ? 'Ease the stick back' : 'Tap S to lift the nose';
  const release = stick ? 'Center the stick' : 'Release S';
  const bank = (right, goal) => stick ? `Stick ${right ? 'right' : 'left'} to ${goal}` : `Tap ${right ? 'D' : 'A'} to ${goal}`;
  const level = bank(s.roll < 0, 'level the wings');
  const wide = Math.abs(s.roll);
  if (wide > 55) return { hint: level };
  if (s.alt < 180 && s.vs < -4) return { hint: wide > 30 ? level : pull };
  if (hands.pitch > 0.2 && s.pitch > 7 && s.vs > 1) return { hint: `${release} · let the nose settle` };
  if (q.ask === 'up' || s.alt < 65) return { hint: s.vs < 3 ? pull : hands.pitch > 0.2 ? `${release} · let the plane climb` : 'Climb clear of the runway' };

  const e = q.e - s.siteE, n = q.n - s.siteN, up = q.u - s.siteU;
  const far = Math.hypot(e, n, up), heading = Math.atan2(e, n) * 180 / Math.PI;
  const off = wrap(heading - s.hdg), right = off > 0;
  const passed = Math.abs(off) > 90 && far > nearest + 60;
  const miss = passed ? outsidePass(q, nearest) : '';
  const line = miss ? `${miss} · turn back for Dallas` : undefined;
  const turn = Math.abs(off) > Math.min(24, 5 + Math.atan2(q.within, far) * 180 / Math.PI);
  const down = stick ? 'Ease the stick forward' : 'Tap W to lower the nose';
  if (s.pitch > 22 || (s.vs > 22 && up < -130)) return { line, hint: `${down} · keep Dallas in sight` };
  if (turn) {
    if ((right ? 1 : -1) * s.roll < 23) return { line, hint: bank(right, `bank ${right ? 'right' : 'left'} toward Dallas`) };
    return { line, hint: stick ? 'Stop rolling · pull gently to turn' : 'Release the roll key · tap S to turn' };
  }
  if (wide > 7) return { hint: level };
  if (up < -0.7 * q.within && s.vs > -8) return { hint: `${down} · aim for the amber circle` };
  if (hands.throttle < 0.55 && s.tas < 150) return { hint: stick ? 'Add power with the throttle' : 'Hold = to add power' };
  return { hint: `Fly within ${q.within} m of the Dallas marker` };
}
