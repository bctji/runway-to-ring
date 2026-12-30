// The core, from the page: the WebAssembly module (orbit_core.h) behind names. The readouts' order is
// the header's enum, and a test reads the header to hold the two equal. MIT.

import {surfaceRead17} from './surface17.js';
import {systemsRead12,ACTION12} from './systems12.js';

export const OUT = [
  't', 'phase', 'auto', 'sas', 'crashed', 'window', 'siteE', 'siteN', 'siteU', 'qw', 'qx', 'qy', 'qz',
  'lat', 'lon', 'alt', 'hdg', 'pitch', 'roll', 'tas', 'mach', 'qbar', 'vs', 'alpha', 'beta', 'g',
  'vorb', 'apo', 'peri', 'inc', 'tApo', 'throttle', 'prop', 'mass', 'gear', 'onGround',
  'ringE', 'ringN', 'ringU', 'ringAxE', 'ringAxN', 'ringAxU', 'ringRefE', 'ringRefN', 'ringRefU',
  'ringRange', 'ringRate', 'sunE', 'sunN', 'sunU', 'vrelE', 'vrelN', 'vrelU', 'portRange', 'airLaw',
  'fdValid', 'fdPhase', 'fdPitch', 'fdHdg', 'fdBank', 'fdThrottle', 'fdAlpha', 'fdLiftBank', 'fdGear', 'fdOn',
];

export const DT = 0.02;
export const AUTO = { off: 0, crew: 1, approach: 2, return: 3, dock: 4, deck: 5, takeoff: 6, autoland: 7, show: 8 };
export const SAS = { hold: 0, prograde: 1, retrograde: 2, target: 3, port: 4, deck: 5 };
export const PHASES = ['HOLD', 'TAKE-OFF ROLL', 'ROTATE', 'CLIMB', 'ASCENT', 'INSERTION', 'ORBIT'];
export const PH = { hold: 0, roll: 1, rotate: 2, climb: 3, ascent: 4, insert: 5, orbit: 6 };
export const SAS_NAMES = ['HOLD', 'PROGRADE', 'RETROGRADE', 'TARGET', 'PORT', 'DECK'];
export const HUB_PORT_M = 350, STANDOFF_M = 300;

// The ring's shape: orbit_core.h's OC_RING_*, OC_HUB_*, OC_DECK_*, OC_YOKE_*, OC_RADIATOR_*, OC_MAST_* and OC_ARRAY_*, held
// equal to them by a test. Spoke k
// runs along sin(2 pi k / spokes) ref + cos(2 pi k / spokes) (ref x axis); the hub's port is at -axis. The
// flight deck is the open sector centred at deck.angle (degrees, the spokes' convention), deck.arc of the
// floor long, its bulkheads outside its ends, its pads on the centreline.
export const RING = {
  spin: 0.0443, floor: 5000, width: 1000, hull: 5040, roof: 4700, rim: 4620, spokes: 6, spoke: 70, hub: 160, port: HUB_PORT_M,
  deck: { angle: 30, arc: 1500, bulkhead: 20, pads: 3, padSpacing: 400, padRadius: 25 },
  // the open world's (ring-air.js): no roof and no bulkheads, and at each spoke's end a beam across the band
  yoke: { r0: 4660, r1: 4700, half: 35 },
  // the hub's fittings, as solid in the core as the rest (orbit_core.h): the collar, the radiators midway between the
  // spokes on the far side, and the solar mast with its arrays, held still and square to the Sun
  collar: { r: 200, half: 60 },
  radiators: { r0: 168, r1: 470, y0: 95, y1: 335, thick: 2 },
  mast: { length: 560, r: 10, footR: 30, foot: 30 },
  arrays: { count: 3, first: 530, step: 160, span: 260, root: 24, chord: 110, thick: 1.2, spar: 3 },
};

// KDFW 17C, its end and true heading (docs/provenance.md, 1f): where every flight starts.
export const START = { lat: 32.91569901, lon: -97.02600098, hdg: 180.3 };

export class Core {
  constructor(module) {
    this.m = module;
    this.s = {};
    this.blocks = [];
    if (module._oc_out_len() !== OUT.length) {
      throw new Error(`the core has ${module._oc_out_len()} readouts and the page knows ${OUT.length}: rebuild one of them`);
    }
  }

  reset(start = START) {
    this.depot17?.flightStart();
    this.recorder?.restart();
    this.m._oc_reset(start.lat, start.lon, start.hdg);
    if(this.surface17)this.enableSurface17();
    return this.read();
  }

  enableSurface17(){
    if(!this.surface17)return;
    this.m._oc_touchdown17_enable(1);
    this.read();
  }

  controls(c) {
    if(this.recorder)this.recorder.input(c);
    this.m._oc_controls(c.pitch, c.roll, c.yaw, c.throttle, c.tx, c.ty, c.tz, c.gear ? 1 : 0, c.brake);
  }

  // A change of who flies, or of the hold, shows in the readouts at once.
  auto(mode) { this.m._oc_auto(mode); this.read(); }
  sas(mode) { this.m._oc_sas(mode); this.read(); }

  step(n,bankController=false) {
    // The browser can group many fixed steps into a single frame. Only emit
    // real pilot ticks, never the copies used by the predictors.
    const tape=this.recorder,d=this.depot17;
    if(n>0&&this.surface17&&!this.ground17)this.enableSurface17();
    if(d&&n>0){
      const record=tape?.recording();
      for(let i=0;i<n;i++){
        if(record&&this.recorder&&!tape.sealed)try{tape.before(this);}catch(error){this.failRecorder(error);}
        if(bankController&&n===1&&this.m._oc_bank_step)this.m._oc_bank_step();
        else this.m._oc_step(1);
        this.read();
        d.after(this);
        d.freight?.step(this);
        if(record&&this.recorder&&!tape.sealed)try{tape.after(this);}catch(error){this.failRecorder(error);}
      }
      return this.s;
    }
    if(n>0 && tape?.recording()){
      for(let i=0;i<n;i++){
        try{tape.before(this);}catch(error){this.failRecorder(error);}
        if(bankController&&n===1&&this.m._oc_bank_step)this.m._oc_bank_step();
        else this.m._oc_step(1);
        this.read();
        if(this.recorder)try{tape.after(this);}catch(error){this.failRecorder(error);}
        if((!this.recorder||tape.sealed)&&i+1<n){this.m._oc_step(n-i-1);this.read();break;}
      }
      return this.s;
    }
    if (bankController && n===1 && this.m._oc_bank_step) this.m._oc_bank_step();
    else if (n > 0) this.m._oc_step(n);
    return this.read();
  }

  // The sightseer and the city escape controller issue bank targets. Give
  // them the original law for one tick without changing pilot preferences.
  bankStep() {
    return this.step(1,true);
  }

  failRecorder(error) {
    // Flight remains live if the observation buffer ever fails to allocate.
    const tape=this.recorder;
    this.recorder=null;tape.enabled=false;
    tape.ctx?.box31?.archive?.recording(false);
    const store=tape.ctx?.blackbox;
    if(store)store.note='Recorder stopped · Review saved clips';
    console.error('Recorder stopped',error);
  }

  hash() { return this.m._oc_hash() >>> 0; }

  equip(profile=1) {
    if (!this.m._oc_systems_enable?.(profile))return false;
    this.read();
    return !!this.systems;
  }

  equipmentAction(id,serial=(this.systems?.serial||0)+1) {
    if(!this.systems||!Object.hasOwn(ACTION12,id)||!Number.isSafeInteger(serial)||serial<1||serial>4294967295)return false;
    const ok=!!this.m._oc_systems_action(ACTION12[id],serial);
    this.read();
    return ok;
  }

  read() {
    const h = this.m.HEAPF64, p = this.m._oc_out() / 8;
    for (let i = 0; i < OUT.length; i++) this.s[OUT[i]] = h[p + i];
    if(this.surface17)this.ground17=surfaceRead17(this.m);
    this.systems=systemsRead12(this.m);
    const pc=this.systems&&this.m._oc_cabin13?.()/8;
    this.cabin13=pc?{valid:!!h[pc+2],kpa:h[pc+2]?h[pc]:null,tempK:h[pc+2]?h[pc+1]:null}:null;
    if(this.systems)this.s.equipment12=this.systems;
    else if(this.s.equipment12)delete this.s.equipment12;
    this.s.ringRoll = this.m._oc_ring_roll?.() || 0;
    this.s.ringPitch = this.m._oc_ring_pitch?.() || 0;
    for (const b of this.blocks) {
      const q = this.m[b.out]() / 8, o = this[b.key];
      for (let i = 0; i < b.names.length; i++) o[b.names[i]] = h[q + i];
    }
    return this.s;
  }

  // A feature's own readouts (orbit_dock.h, orbit_return.h, ...): another block of doubles, read with
  // the main one after every step into this[key]. Refused, loudly, when the core and the page disagree.
  addBlock(key, out, len, names) {
    if (typeof this.m[out] !== 'function' || typeof this.m[len] !== 'function') throw new Error(`the flight core has no ${out}: rebuild it`);
    const n = this.m[len]();
    if (n !== names.length) throw new Error(`${out} has ${n} readouts and the page knows ${names.length}: rebuild one of them`);
    this.blocks.push({ key, out, len, names });
    this[key] = {};
    this.read();
    return this[key];
  }
}

// The module, made: createOrbitCore is the Emscripten factory the page's build puts before the page,
// the core as WebAssembly. Where a host refuses WebAssembly, the same core compiled to plain JavaScript
// (createOrbitCoreJs, when the build carries it) runs instead, and the page says so.
export async function loadCore(factory = globalThis.createOrbitCore, fallback = globalThis.createOrbitCoreJs) {
  if (typeof factory !== 'function') throw new Error('the flight core is missing from the page: build it with tools/build.mjs --core');
  try {
    return new Core(await factory());
  } catch (e) {
    if (typeof fallback !== 'function') throw e;
    const core = new Core(await fallback());
    core.note = `The flight core runs as JavaScript: this page may not run WebAssembly (${e.message || e})`;
    return core;
  }
}
