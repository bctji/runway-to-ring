// A wing in moist air. The aircraft's motion and the water calculation
// supply the signal. Nothing in the picture feeds the flight. MIT.

import { smooth } from './craft-mesh.js';
import { condensed, tipPull, veil, wingLoad } from './fx-math.js';
import { HINGE, SPAN, trailing } from './craft-shape.js';

const wet = (metres) => -Math.expm1(-1.35 * Math.max(0, metres));
const off = { air: false, g: 0, strength: 0, blend: 0, cloud: 0, vortex: 0, thread: 0, phase: 0 };

// The core reports total specific force. Bound it by what this wing could
// be carrying so a hard launch, a jet-borne hover and a deck impact cannot
// pull a cloud from the air. Ring flight uses the local moving atmosphere.
// 'strength' is for sound too. A dry pull can still be heard.
export function load13(s, wind, moisture, mist, sonic, inRing = false) {
  const { q, rho, v, p } = wind;
  if (!(p > 500 && rho > 0.01 && v > 30 && q > 60 && s.mass > 0)
    || ![p, rho, v, q, s.mass, s.alpha, s.t].every(Number.isFinite)) return { ...off };
  if (s.onGround > 0.5 || s.crashed > 0.5) return { ...off, air: true };

  const wing = wingLoad(s.alpha, q, s.mass);
  const g = inRing || !Number.isFinite(s.g) ? wing : Math.min(Math.abs(s.g), wing * 1.15);
  const strength = smooth(1.65, 5.55, g) * smooth(200, 2500, q);
  // Texture offsets advance in whole turns over 16 s. No speed * absolute
  // mission time, which would jump at each throttle or velocity change.
  const phase = ((s.t % 16) + 16) % 16 / 16;
  const state = { ...off, air: true, g, strength, phase };
  if (!(moisture.damp > 0 && moisture.T > 0)) return state;
  const pull = Math.min(0.8, tipPull(g, s.mass, rho, v, p) * sonic.grown);
  state.thread = veil(condensed(moisture.T, p, moisture.damp, 1 - pull));
  // Near Mach 1 or after a vortex burst, hand the view back to the
  // existing shock-front and separated-wake volumes. This is the attached
  // cloud on the upper side of a loaded delta, not an angle-of-bank cue.
  const attached = smooth(1, 7, s.alpha) * (1 - smooth(26, 49, s.alpha))
    * (1 - smooth(0.84, 0.97, inRing ? 0 : s.mach || 0)) * (1 - mist.burst);
  const water = mist.sheet + 0.26 * mist.core;
  state.cloud = strength * attached * wet(water);
  state.vortex = strength * attached * wet(state.thread + 0.33 * mist.core);
  state.blend = smooth(1.8, 4.15, g) * attached * smooth(0, 0.24, water);
  return state;
}

// Paired emission stations in the craft's drawing axes (forward, up,
// starboard), metres. The outboard ones are on the actual cut tips,
// the inboard ones are the ends of the rolled-up leading-edge sheets.
export const TIP13 = [trailing(SPAN / 2) + 0.08, -0.60, SPAN / 2 - 0.06];
export const ROLL13 = [-14.95, 0.81, 7.25];

export function station13(side, outer, deflection = 0) {
  const [x, y, z] = outer ? TIP13 : ROLL13;
  // The clipped end of the outer panel turns about the real elevon hinge.
  // Read its current travel. Asking for pitch does not move it instantly.
  if (outer && deflection) {
    const arm = x - HINGE;
    return [HINGE + arm * Math.cos(deflection), y + arm * Math.sin(deflection), side * z];
  }
  return [x, y, side * z];
}
