// sea-blown.js — what a craft does to the water it is low over, as sums without a browser: how hard each of its jets strikes it, how hard the craft itself
// presses on it as it goes over, past Mach 1 with its shock, and what of the water that raises. sea-spray.js draws it. MIT.

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Where a jet strikes the water, how wide it is there, m, and how hard it pushes, Pa: over: m of its mouth over it; down: the sine of how far under the level it points; thrust: N. */
export function jetOn({ over, down, thrust }) {
  if (!(down > 0.02) || !(thrust > 0) || !(over > 0)) return { way: Infinity, wide: 0, push: 0, force: 0 };
  const way = over / down, wide = 0.6 + 0.10 * way, force = thrust * Math.min(1, down * 1.2);
  return { way, wide, push: force / (Math.PI * wide * wide), force };
}
/** How hard the craft presses on the water under it as it goes over, Pa: its weight, spread as wide as it is high; and past Mach 1 the nose's shock (Whitham's far field). */
export function pressOn({ over, load, mach }) {
  if (!(over > 0) || over > 400) return 0;
  const lift = load / (2 * Math.PI * Math.max(over, 5) ** 2);
  const shock = mach > 1 ? 0.06 * 101325 * (mach * mach - 1) ** 0.125 * (33 / Math.max(over, 5)) ** 0.75 * smooth(1, 1.015, mach) : 0;
  return lift + shock;
}
/** How much spray a push raises, 0 to 1. Air driven at water takes it up once it pushes harder than the water's skin and weight hold it down: some hundreds of pascals, a gale's. (Chosen for the picture.) */
export const raised = (push) => smooth(260, 2600, push);
/** The two walls of it that stand up behind a craft low and fast enough: how much of them there is, 0 to 1, and how tall, m. */
export function standsBehind({ press, fast, over, mach }) {
  const much = raised(press) * smooth(35, 110, fast) * smooth(130, 55, over);
  return { much, tall: much > 0 ? (7 + 15 * smooth(0.97, 1.02, mach)) * Math.sqrt(much) : 0 };
}
