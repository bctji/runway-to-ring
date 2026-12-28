// Read-only presentation of the three surface contacts in touchdown17.cpp.
// The landing films save wash, radius, gap and body point. No dependence on
// the live impulse counter, which is cumulative and absent from a film. MIT.
import { mouth } from './craft-shape.js';
import { HALF_C, HALF_S, MAST, onDeck } from './ring-deck-plan.js';

const RAD = Math.PI / 180;
const cap = x => Math.max(0, Math.min(1, x));
const LIFT = [6.475, -1, 0];   // actual belly aperture, not the force arm
const BRIGHT = 1.2 * 60000 * 9.80665;  // full drive, for scaling the picture only
const MAST_D2 = MAST.along ** 2 + MAST.across ** 2;

export function deckStrike19(g, craft, roof, pad, swivel, tv, throttle, bias = 0) {
  if (!g?.enabled || g.jets?.length !== 3) return null; // original flight or tape
  const strike = [0, 0, 0], heat = [0, 0], lights = [], blast = [0, 0];
  const result = { strike, heat, lights, blast };
  if (g.zone !== 2) return result;
  const pose = { swivel };
  if (tv?.flying > 0.5) {
    pose.gimbalPitch = (tv.gimbalPitch || 0) * RAD;
    pose.gimbalYaw = (tv.gimbalYaw || 0) * RAD;
    pose.gimbalRoll = (tv.gimbalRoll || 0) * RAD;
  }
  const offset = (v, p, n) => v.addScaledVector(craft.nose, p[0] * n)
    .addScaledVector(roof, p[1] * n).addScaledVector(craft.wing, p[2] * n);
  const place = p => offset(craft.at.clone(), p, 1);
  const reach = 3 + 5 * throttle;
  const illuminate = (at, share) => {
    const height = onDeck(at.toArray())[2];
    if (height < .7) at.addScaledVector(at.clone().setY(0).normalize(), height - .7);
    if (share > 0) lights.push({ at, share });
  };
  let strongest = 0;
  for (let i = 0; i < 3; ++i) {
    const j = g.jets[i];
    if (!j.on || !(j.wash > 0 && j.radius > 0 && j.gap >= 0)) continue;
    const point = place(j.point), [s, c] = onDeck(point.toArray());
    // Undo the core's display conversion from pressure to wash speed. Use
    // footprint area so a wider, weaker pool is not mistaken for a dead feed.
    const share = cap(Math.max(.1, g.rho) * j.wash ** 2 * Math.PI * j.radius ** 2 / BRIGHT);
    const at = place(i === 0 ? LIFT : mouth(i === 1 ? -1 : 1, pose).p);
    illuminate(at.lerp(point, cap(reach / (at.distanceTo(point) || 1))), share);

    // The deck's wet skirt has one emitter. Centre it on an actual contact,
    // never in the empty space between the belly outlet and the two bells.
    // Rubber17 draws the separate material clouds at all three contacts.
    if (Math.abs(s) > HALF_S || Math.abs(c) > HALF_C) continue;
    const u = cap((75 - j.gap) / 69), strength = share * u * u * (3 - 2 * u);
    if (strength > strongest) {
      strongest = strength;
      strike[0] = s;
      strike[1] = c;
    }
    strike[2] = cap(strike[2] + strength);
    for (let k = 0; k < 2; ++k) {
      const ds = s - pad - (k ? -17.6 : 17.6);
      // The fixed grates are about 8 m across. Heat only the one under
      // this footprint, with a soft edge as a gimballed jet sweeps past.
      const overlap = Math.exp(-(ds * ds + c * c) / (4.2 ** 2 + j.radius ** 2));
      heat[k] = cap(heat[k] + 4.5 * strength * overlap);
      // The shader moves diagonally opposite masts together. Scale each
      // pair by proximity to its nearer mast, unity at the pad centre.
      const a = s - pad, b = k ? -c : c;
      const d2 = a * a + b * b + MAST_D2 - 2 * Math.abs(a * MAST.along + b * MAST.across);
      blast[k] = cap(blast[k] + strength * 2 * MAST_D2 / (MAST_D2 + d2));
    }
  }
  // A horizontal burn can still light the walls without touching the deck.
  // Never use those free plumes as evidence of spray, heat or mast shake.
  if (!lights.length && throttle > .01 && (Math.sin(swivel) < .12 || onDeck(craft.at.toArray())[2] > 75)) {
    for (const side of [-1, 1]) {
      const bell = mouth(side, pose);
      illuminate(offset(place(bell.p), bell.d, reach), throttle * .5 * (1 + side * bias));
    }
  }
  return result;
}
