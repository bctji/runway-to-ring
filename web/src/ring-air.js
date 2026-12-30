// ring-air.js — the open Ring on the page: which world is flown in and the button that changes it, how much of a wind goes
// over its floor and the button for that, the air's readouts at the craft, and the air by height as a table filled once from the core's own function (orbit_ring_air.h), so that the
// picture, the sound and the walk all have the one air and none of them its formula. MIT.

import { fmtDistance } from './hud.js';
import { RingFly, leverForWings } from './ring-fly.js';

// orbit_ring_air.h's, held equal to it by a test
export const RING_AIR_OUT = ['open', 'height', 'inside', 'sigma', 'pressure', 'nozzleSigma', 'nozzlePressure', 'nozzleHeight', 'airspeed', 'qbar', 'suck',
  'jetOn', 'jetS', 'jetC', 'jetRange', 'jetSlant', 'jetRadius', 'jetPressure', 'jetWash', 'jetDust',
  'wind', 'windAlong', 'windAcross', 'windUp', 'refused', 'pitch', 'bank'];
export const AIR = { rho: 0, pressure: 1, temp: 2, sound: 3, sigma: 4 };
export const WORLD = { roofed: 0, open: 1 };
export const AIR_TOP_M = 300, WORLD_CLEAR_M = 8000;

// The Ring's air h m over the floor and y m along the axis from its plane, by the core: { rho, pressure, temp, sound, sigma }.
export function airAt(core, h, y = 0) {
  if (!core.airPlace) core.airPlace = core.m._malloc(8 * Object.keys(AIR).length);
  core.m._oc_ring_air(h, y, core.airPlace);
  const heap = core.m.HEAPF64, at = core.airPlace / 8;
  return Object.fromEntries(Object.entries(AIR).map(([name, i]) => [name, heap[at + i]]));
}

// The density over the floor's, at n + 1 heights evenly from the floor (0) to the layer's top (n): what a shader or a
// sound samples. In a straight line between two of 256, it is within 0.0002 of the core's.
export function airTable(core, n = 256) {
  const sigma = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) sigma[i] = airAt(core, (AIR_TOP_M * i) / n).sigma;
  return { top: AIR_TOP_M, n, sigma };
}

// The table read at a height, as a shader's linear filter reads it.
export function sigmaIn(table, h) {
  if (!(h < table.top)) return 0;
  const x = (Math.max(h, 0) / table.top) * table.n, i = Math.min(Math.floor(x), table.n - 1);
  return table.sigma[i] + (table.sigma[i + 1] - table.sigma[i]) * (x - i);
}

// What the page says when a world is asked for: which it is now, or why the Ring will not change. The core refuses while the
// craft is docked, on the deck or near: the walls do not move under a craft. s: the readouts; dock, deck: docking's and the
// deck's, where the page has them.
export function worldText(open, done, s, dock = null, deck = null) {
  if (done) return open ? `The open Ring: no roof over the band, and air on its floor that thins to nothing ${AIR_TOP_M} m up` : 'The roofed Ring: glass over the town, the deck in vacuum between bulkheads';
  const does = open ? 'opens' : 'closes';
  if (dock && dock.docked > 0.5) return `The Ring ${does} only while nothing is docked at it: its walls do not move with a craft held to them`;
  if (deck && deck.onDeck > 0.5) return `The Ring ${does} only while nothing is on its deck: its walls do not move with a craft among them`;
  return `The Ring ${does} only while the craft is clear of it, ${WORLD_CLEAR_M / 1000} km from its centre or more: it is ${fmtDistance(s.ringRange)} from it now`;
}

// ---- the wind ----------------------------------------------------------------------------------------------------------
// How much of one there is over the open floor (oc_ring_wind): a breeze, unless another is asked for, or none. In a calm the autoland
// solves its way once and has hardly a reason to change its mind; in a breeze one can see it solving. (The core by itself has no wind until
// it is asked for one.) One seed, so that it is the same wind every time: the runway's number.
export const WINDS = [{ name: 'calm', strength: 0 }, { name: 'breeze', strength: 1 }, { name: 'fresh', strength: 2 }, { name: 'strong', strength: 3 }];
export const WIND_SEED = 17, WIND_AT_FIRST = 1;

// ?wind=2, or its name: which of WINDS. undefined where none is asked for, null for what is no wind of these.
export function windAsked(search) {
  const q = new URLSearchParams(search).get('wind');
  if (q === null) return undefined;
  const i = WINDS.findIndex((w, k) => String(k) === q || w.name === q.toLowerCase());
  return i < 0 ? null : i;
}

// That wind now, s m along the floor from the deck's centre (+ spinward), c m across it (+ along the axis) and h m up: m/s
// along, across and up. Whatever moves in it on the page asks here.
export function windAt(core, s, c, h) {
  if (!core.windPlace) core.windPlace = core.m._malloc(8 * 3);
  core.m._oc_ring_wind_at(s, c, h, core.windPlace);
  const at = core.windPlace / 8, heap = core.m.HEAPF64;
  return { along: heap[at], across: heap[at + 1], up: heap[at + 2] };
}

// As a pilot coming in against the spin has it: how fast, and which way it blows on their own compass, radians to the right
// of straight ahead. The nose is antispinward and the right wing toward -axis.
export const windSeen = ({ along, across }) => ({ speed: Math.hypot(along, across), way: Math.atan2(-across, -along) });

export function windText(i, open) {
  if (!open) return 'The roofed Ring\'s deck is in vacuum: a wind wants the open Ring (OPEN RING, from 8 km off)';
  return ['Calm over the Ring\'s floor', 'A breeze over the Ring\'s floor, a few metres a second, and it wanders',
    'A fresh wind over the Ring\'s floor. The last of the way in is in it', 'A strong wind over the Ring\'s floor, and gusts to match: the last of the way in is in it'][i];
}

export const ringAir = {
  name: 'ringAir',

  init(ctx) {
    ctx.core.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
    const grid = document.getElementById('buttons');
    if (grid) {   // OPEN RING, lit while it is open; autoland-view.js puts AUTOLAND beside it
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'btn-world';
      b.dataset.cmd = 'world';
      b.textContent = 'OPEN RING';
      b.title = 'The Ring with no roof over its band, and air on its floor: the world the autoland flies in';
      b.addEventListener('click', (e) => { ctx.input.commands.push('world'); e.stopPropagation(); });
      (grid.querySelector('.group') || grid).appendChild(b);
      this.button = b;
      const w = document.createElement('button');   // WIND, beside it, and how much of one
      Object.assign(w, { type: 'button', id: 'btn-wind', title: 'A wind over the open Ring\'s floor: calm, a breeze, fresh, strong' });
      w.dataset.cmd = 'wind';
      w.addEventListener('click', (e) => { ctx.input.commands.push('wind'); e.stopPropagation(); });
      b.after(w);
      this.windButton = w;
    }
    const wind = windAsked(location.search);
    this.wind = wind ?? WIND_AT_FIRST;
    if (wind === null) ctx.say(`?wind= takes 0 to ${WINDS.length - 1}, or ${WINDS.map((x) => x.name).join(', ')}`);
    // the page opens on the open Ring, which is the better place to come to; the core's own default stays the roofed one
    const asked = new URLSearchParams(location.search).get('world');
    this.set(ctx, asked in WORLD ? WORLD[asked] : WORLD.open);
    this.show(ctx);
  },

  show(ctx) {
    const open = ctx.core.ringAir.open > 0.5;
    if (this.button && this.shown !== open) this.button.setAttribute('aria-pressed', String(open));
    this.shown = open;
    if (this.windButton && this.windShown !== this.wind) {
      this.windButton.innerHTML = `WIND<small>${WINDS[this.wind].name.toUpperCase()}</small>`;
      this.windButton.setAttribute('aria-pressed', String(this.wind > 0));
      this.windShown = this.wind;
    }
  },

  // The wind asked for, in force: a new flight takes the core's away, and in the roofed Ring there is none to have.
  blow(ctx) {
    // Before the handoff the recording owns wind. Afterward the pilot
    // inherits that air, independent of the current player's wind preference.
    if (ctx.box31?.flying) return;
    const ra = ctx.core.ringAir, want = WINDS[this.wind].strength;
    if (ra.open > 0.5 && Math.abs(ra.wind - want) > 1e-9) { ctx.core.m._oc_ring_wind(WIND_SEED, want); ctx.core.read(); }
  },

  // Ask the core for a world; what it says is in force. It refuses near the Ring: the walls do not move under a craft.
  set(ctx, world) {
    const now = ctx.core.m._oc_world(world);
    ctx.core.read();
    return now === world;
  },

  // 'world' changes it to the other; 'world-open' and 'world-roofed' ask for the one (the tour does), saying nothing when it
  // is that one already.
  command(c, ctx) {
    if (c === 'wind') {   // the next of them
      const open = ctx.core.ringAir.open > 0.5;
      if (open) this.wind = (this.wind + 1) % WINDS.length;
      this.blow(ctx);
      ctx.say(windText(this.wind, open));
      return true;
    }
    if (/^sas[0-4]$/.test(c)) leverForWings(ctx.core.read(), ctx.core.deck, ctx.input.hands);   // and the hold asked for is main.js's to give
    if (c !== 'world' && c !== 'world-open' && c !== 'world-roofed') return false;
    const is = ctx.core.ringAir.open > 0.5, open = c === 'world' ? !is : c === 'world-open';
    if (c !== 'world' && open === is) return true;
    ctx.say(worldText(open, this.set(ctx, open ? WORLD.open : WORLD.roofed), ctx.core.s, ctx.core.dock, ctx.core.deck));
    return true;
  },

  update(ctx) { this.blow(ctx); this.show(ctx); this.fly.update(ctx); },

  // A person flying inside the Ring (ring-fly.js): the eye, the way the craft goes, and the words. The hooks after this one's may
  // have their own: the crews' views, the approach's.
  fly: new RingFly(),
  touch: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
  pose(ctx, base, { axes, P }) { return this.fly.pose(ctx, base, axes, P); },
  going(ctx) { return this.fly.going(ctx); },
  hud(ctx) { return this.fly.hud(ctx); },
  status(ctx) { return this.fly.status(ctx, this.touch); },
};
