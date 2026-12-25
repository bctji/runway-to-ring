// craft-flood.js — the floods in the strakes' roots, turned to the floor when the wheels are down over the Ring's floor in the dark, without a browser: where they
// point, how strong they are, and how they are turned down as the floor comes up. On its jets the craft stands nose up, and the leg lamps with it, at nothing:
// these point at the floor whichever way the nose stands, 55 degrees ahead of straight down, so that their pool lies well before the nose, 1.4 times as far
// ahead as the craft is high, where the eye behind the craft is looking, and not under the belly; it is about as wide as the craft is high, and twice as long. They are there from 300 m, the top of the Ring's air. Over 100 m their light on the floor falls as the square of the
// height, which is how the pool comes up out of the dark: a quarter as bright from the autoland's fix, 200 m up, as on the way in to the pad. Under 100 m they
// are turned down as the floor comes up, as a pilot would, so that the floor under them is as bright as it was at 100 m and never a glare. Chosen: the
// strength, the spread, and the 100 m. fx.js lays the pool on the deck's plating (fx-light.js) and draws the shaft; the Ring's land has it in its own
// picture (ring-ground.js). MIT.

export const FLOOD = {
  from: 300,                           // m over the floor: on from here down
  ahead: (55 * Math.PI) / 180,         // of straight down, toward the nose's way along the floor
  edge: 0.88,                          // the cosine at which the pool ends: a hot middle, and no edge to see
  wide: 2.4,                           // m of pool a metre of height, either way from its middle, for whoever has to cover it
  light: [690000, 659000, 590000],     // the two as one: colour times power, in the units the pools are reckoned in
  full: 100,                           // m: over this at full power
  least: 0.004,                        // of full power: never less
  at: [7.2, -0.6, 0],                  // between the two, the craft's axes: forward, up, right
  land: 4,                             // times as much on the Ring's land and water as on the deck's plating, for the same lamp: by eye, so that the pool goes from the one
                                       // to the other without a step at the deck's edge. The two pictures are reckoned in units of their own (ring-open.js, fx.js)
};

// Their colour times their power now, or null while they are out. height: of the lamps over the floor, m; dark: how far it is night there, 0 to 1; gear:
// whether the wheels are down, and locked.
export function floodLight(height, dark, gear = true) {
  if (!gear || !(dark > 0.02) || !(height < FLOOD.from) || !(height > -5)) return null;
  const dim = Math.min(1, Math.max(FLOOD.least, (Math.max(height, 0) / FLOOD.full) ** 2));
  return FLOOD.light.map((x) => x * dim * dark);
}

// What they lay on a level floor at the pool's middle, as a share of colour times power: over the way to it, squared, by the slant.
export const floodAt = (height) => Math.cos(FLOOD.ahead) ** 3 / Math.max(height, 0.5) ** 2;

// Where a flood's pool lies on the floor, for whoever lays a sheet to draw it on (fx-light.js): its middle, where the lamp's own line meets the floor, and how
// far the sheet has to go from there either way. p: the lamp, [ahead, up, aside] in the floor's axes; beam: the way it points, there; wide: FLOOD.wide.
export function floodSheet(p, beam, wide) {
  const down = p[1] / Math.max(0.2, -beam[1]);
  return { to: [p[0] + beam[0] * down, p[2] + beam[2] * down], w: wide * p[1] + 8 };
}
