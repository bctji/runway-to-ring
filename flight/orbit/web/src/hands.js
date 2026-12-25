// The page's other hands. Its maps are painted by code, some seconds of it: the coasts and the towns, the weather, the Milky Way,
// the Moon, the Ring's land. On one processor's thread they are painted one after another while nothing on the page moves;
// here they are given to workers, and are done side by side while the page goes on. A worker is made of the page's own script,
// whose text it is given: the page stays one file and grows by nothing. Where a host will have no workers, get() paints what is
// asked for there and then, as the page always did. Every painter is a plain function of plain numbers, so that a map is the
// same map whoever paints it. MIT.

import { homeLights, worldLights } from './earth-lights.js';
import { landGrids, paintLand, paintShape } from './earth-map.js';
import { noiseBlocks } from './earth-noise.js';
import { paintWeather } from './earth-weather.js';
import { maskBytes, paintLights, placesOf } from './land.js';
import { paintMoon } from './moon-face.js';
import { bakeDeck, bakeMast } from './ring-deck-light.js';
import { turnedAbout } from './ring-fronts.js';
import { groundUnder, land, landPlan } from './ring-land.js';
import { LandMaps, lamps } from './ring-land-paint.js';
import { skylineBytes } from './ring-light.js';
import { skylineAt } from './ring-wall-plan.js';
import { paintTrees } from './ring-tree-paint.js';
import { paintMilkyWay } from './sky-milky.js';

const blocks = new Map(), noise = (n) => { if (!blocks.has(n)) blocks.set(n, noiseBlocks(n)); return blocks.get(n); };

// What a hand can be asked for: plain values in, typed arrays and plain values out.
export const WORK = {
  mask: (w) => maskBytes(w),
  cities: (w) => paintLights(w),
  noise: (n) => noiseBlocks(n),
  shape: () => paintShape(),
  land: (w, day) => paintLand(w, day),
  weather: (w, day, start, grain) => paintWeather({ w, day, start, blocks: noise(grain) }),
  world: (share) => { landGrids(); return worldLights(placesOf(), share); },
  home: (lat, share) => homeLights(lat, share),
  milky: (grain, w) => paintMilkyWay(noise(grain), w),
  moon: (w) => { const { width, height, albedo, relief } = paintMoon(w); return { width, height, albedo, relief }; },
  ringLand: (w, h) => {
    const m = new LandMaps(w, h).paint();
    for (const x of land().houses) { groundUnder(x); turnedAbout(x); }   // kept with each house, and so in the plan
    return { w, h, colour: m.colourBytes(), distance: m.distanceBytes(), detail: m.detailBytes(), plan: landPlan(), lamps: lamps() };
  },
  skyline: () => skylineBytes(skylineAt, (c) => (c.depth > 0 ? 0.16 + 0.3 * ((c.own * 7.31) % 1) : 0.05)),   // about what the shader's rooms add up to (ring-walls.js, busy)
  trees: (size) => paintTrees(size),
  deck: (w, h) => bakeDeck(w, h),
  mast: (n, all) => bakeMast(n, all),
};

const keyOf = (name, args) => JSON.stringify([name, ...args]);
// The buffers in a result, to be handed over and not copied.
function buffers(x, out = new Set()) {
  if (ArrayBuffer.isView(x)) { if (x.buffer instanceof ArrayBuffer) out.add(x.buffer); } else if (x && typeof x === 'object') for (const v of Object.values(x)) buffers(v, out);
  return out;
}

export class Hands {
  // text: the page's own script; most: how many workers at once.
  constructor({ text = '', most = 4 } = {}) {
    this.text = text;
    this.most = most;
    this.workers = [];
    this.queue = [];                 // asked for and not begun: { key, name, args }
    this.jobs = new Map();           // key -> { promise, settle, value, done }
    this.refused = !text || typeof Worker !== 'function' || typeof Blob !== 'function';
    this.made = 0;
  }

  // Whether the page has other hands: false where no worker could be made.
  get many() { return !this.refused; }

  // Begins a piece of work, the first asked for first, and gives its promise; true once it is there, or cannot be done elsewhere.
  ask(name, ...args) {
    const key = keyOf(name, args);
    let job = this.jobs.get(key);
    if (job) return job.promise;
    job = { done: false, value: undefined };
    job.promise = new Promise((settle) => { job.settle = settle; });
    this.jobs.set(key, job);
    if (this.refused) { job.settle(false); return job.promise; }
    this.queue.push({ key, name, args });
    this.begin();
    return job.promise;
  }

  // Whether it is painted, or nobody but this thread will ever paint it.
  ready(name, ...args) { const job = this.jobs.get(keyOf(name, args)); return this.refused || Boolean(job && job.done); }

  // The thing itself: what a hand has made of it, or else made here and now. It is given once, and forgotten.
  get(name, ...args) {
    const key = keyOf(name, args), job = this.jobs.get(key);
    this.jobs.delete(key);
    if (job && job.done) return job.value;
    this.queue = this.queue.filter((q) => q.key !== key);
    return WORK[name](...args);
  }

  begin() {
    while (this.queue.length) {
      let w = this.workers.find((x) => !x.at);
      if (!w) {
        if (this.workers.length >= this.most || !(w = this.hire())) return;
      }
      w.at = this.queue.shift();
      w.worker.postMessage(w.at);
    }
    // nothing left to begin: a hand that stands idle for a while is let go, and its memory with it
    for (const w of this.workers) if (!w.at && !w.going) w.going = setTimeout(() => this.let(w), 4000);
  }

  hire() {
    let worker;
    try {
      this.url ||= URL.createObjectURL(new Blob([this.text], { type: 'text/javascript' }));
      worker = new Worker(this.url);
    } catch { this.refuse(); return null; }
    const w = { worker, at: null, going: 0 };
    worker.onmessage = ({ data }) => {
      const job = this.jobs.get(data.key);
      w.at = null;
      if (job) { if (!data.failed) Object.assign(job, { done: true, value: data.value }); job.settle(job.done); this.made++; }   // failed there, it is painted here when it is asked for, and fails here where it is seen
      this.begin();
    };
    worker.onerror = (e) => { e.preventDefault?.(); this.refuse(); };       // a host that lets a worker be made, and not run
    this.workers.push(w);
    return w;
  }

  let(w) { if (w.at) return; w.worker.terminate(); this.workers = this.workers.filter((x) => x !== w); }

  // No workers here after all: whoever waits is told, and paints for themselves.
  refuse() {
    this.refused = true;
    for (const w of this.workers) w.worker.terminate();
    this.workers = [];
    this.queue = [];
    for (const job of this.jobs.values()) if (!job.done) job.settle(false);
  }
}

// In a worker the page's script comes here, and does nothing else (main.js).
export function serve(scope) {
  scope.onmessage = ({ data }) => {
    try {
      const value = WORK[data.name](...data.args);
      scope.postMessage({ key: data.key, value }, [...buffers(value)]);
    } catch (e) { scope.postMessage({ key: data.key, failed: String(e && e.message) }); }
  };
}

export const inWorker = typeof document === 'undefined' && typeof postMessage === 'function' && typeof importScripts === 'function';
const script = typeof document === 'undefined' ? null : document.currentScript;
// The page's own hands: as many as there are processors to spare, and four at the most, for there are no more long pieces than that.
export const hands = new Hands({ text: script ? script.textContent : '', most: Math.max(1, Math.min(4, ((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2) - 1)) });
