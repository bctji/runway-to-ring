#!/usr/bin/env node
// Headless paired guard examples. No renderer, training, network or state writes into the core. MIT.
import { closeSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { why } from '../web/test/three-here.mjs';
import { built, vessel } from '../web/test/city-guard-flight.mjs';
import { AUTO, DT, SAS, START } from '../web/src/core.js';
import { HANDS } from '../web/src/hands-hud.js';
import { SCENE, handsFor } from '../web/src/scenes-cards.js';
import { WIND_SEED } from '../web/src/ring-air.js';
import { CityGuard } from '../web/src/city-guard.js';
import { makeAirspace } from '../web/src/airspace.js';
import { noiseBlocks } from '../web/src/earth-noise.js';

const format = 'homestead.guard-lab/1';
const families = ['tower', 'turn', 'takeoff', 'dip'];
const usage = 'node tools/guard-lab.mjs --out FILE.jsonl [--seed UINT32] [--start INDEX] [--count 1..48] [--case all|tower|turn|takeoff|dip] [--stride 1..50] [--max-steps 1..6000]';
const str = { type: 'string' };
const { values } = parseArgs({ options: { out: str, seed: str, start: str, count: str, case: str, stride: str, 'max-steps': str, help: { type: 'boolean' } } });
if (values.help) { console.log(usage); process.exit(0); }
function integer(key, fallback, min, max) {
  const raw = values[key] ?? String(fallback), n = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(n) || n < min || n > max) throw Error('Bad --' + key + '. ' + usage);
  return n;
}
const seed = integer('seed', 1703, 0, 0xffffffff), count = integer('count', 6, 1, 48);
const startIndex = integer('start', 0, 0, 0xffffffff - count + 1), stride = integer('stride', 1, 1, 50);
const maxSteps = values['max-steps'] === undefined ? null : integer('max-steps', 0, 1, 6000);
const family = values.case ?? 'all';
if (!values.out?.toLowerCase().endsWith('.jsonl') || !['all', ...families].includes(family)) throw Error(usage);
if (why) throw Error(why);
const { DfwGuard, airportSites } = await import('../web/src/dfw-guard.js');
const { Standing } = await import('../web/src/earth-standing.js');
const east = airportSites().find(b => b.id === 'dfw-tower-East');
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const hashes = { flightModule: sha(built), recorder: sha(new URL(import.meta.url)) };
for (const key of ['airspace-module', 'airspace', 'city-guard', 'dfw-guard', 'dfw-recovery', 'dfw-recovery-tracts',
  'city-plan', 'city-lanes', 'city-render-sites', 'city-render-mesh', 'ring-edges', 'ring-civic-shapes', 'ring-wood',
  'ring-garden-plan', 'ring-land', 'ring-wall-plan', 'ring-deck-plan', 'earth-standing', 'earth-noise', 'core', 'frames', 'paint']) {
  hashes[key] = sha(new URL('../web/src/' + key + '.js', import.meta.url));
}
for (const file of ['../core/city_airspace.cpp', '../core/city_steer.h', '../../web/data/kdfw.json', '../../web/src/airport-layout.js']) {
  hashes[file] = sha(new URL(file, import.meta.url));
}

// Fixed first instance of each family, then seeded variations. Parameters are
// generated once per pair, never from a guard-dependent state or outcome.
function scenario(index) {
  const type = family === 'all' ? families[index % families.length] : family;
  const varied = index >= (family === 'all' ? families.length : 1);
  const pairSeed = (seed + Math.imul(index + 1, 0x9e3779b9)) >>> 0;
  let state = pairSeed;
  const random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
  const pick = (a, b) => a + Math.floor(random() * (b - a + 1));
  const p = { index, pairSeed, type, varied, world: type === 'turn' ? 'Ring' : 'DFW',
    hands: type === 'dip' ? HANDS.calm : HANDS.free };
  if (type === 'tower') return { ...p, yawTicks: varied ? pick(74, 80) : 77, throttle: varied ? pick(96, 100) / 100 : 1,
    releaseTick: 2200, budget: 2400, goal: 'stopped_and_released' };
  if (type === 'turn') {
    const roll = varied && random() < 0.5, sign = varied && random() < 0.5 ? -1 : 1;
    return { ...p, roll: roll ? sign * pick(10, 15) / 100 : 0, yaw: roll ? 0 : sign * (varied ? pick(80, 100) / 100 : 1),
      wind: varied ? pick(0, 3) : 1, windSeed: varied ? pick(1, 2147483647) : WIND_SEED,
      releaseTick: varied ? pick(800, 1250) : 1250, budget: 1750, goal: 'clear_manual_flight_after_release' };
  }
  if (type === 'takeoff') return { ...p, rotateTick: varied ? pick(450, 600) : 500, pullTicks: 90, gearDelay: 150,
    budget: 1600, goal: 'climbing_off_17C' };
  return { ...p, headingDeg: varied ? pick(100, 300) / 100 : 1, startM: 32, speedMps: 145, propKg: 17000,
    pushTick: 1037, pushTicks: varied ? pick(5, 10) : 8, budget: 1750, goal: 'past_first_tract_climbing' };
}

function request(p, initial, i) {
  const h = { ...initial, brake: 0 };
  switch (p.type) {
    case 'tower': h.throttle = i < p.releaseTick ? p.throttle : 0; h.yaw = i < p.yawTicks ? -1 : 0; break;
    case 'turn': if (i < p.releaseTick) { h.roll = p.roll; h.yaw = p.yaw; } break;
    case 'takeoff':
      h.throttle = 1; h.pitch = i >= p.rotateTick && i < p.rotateTick + p.pullTicks ? 1 : 0;
      h.gear = i < p.rotateTick + p.gearDelay; break;
    case 'dip': h.pitch = i >= p.pushTick && i < p.pushTick + p.pushTicks ? -1 : 0; break;
  }
  return Object.freeze(h);
}

let field;
function begin(c, p, guard) {
  c.reset();
  c.m._oc_world(p.world === 'Ring' ? 1 : 0);
  const ok = p.type === 'dip' ? c.m._oc_begin(START.lat, START.lon, p.headingDeg, p.startM, p.speedMps, p.propKg) :
    c.m._oc_scene(p.world === 'Ring' ? SCENE.floor : SCENE.runway);
  if (ok !== 1) throw Error('Scene setup failed for ' + p.type);
  c.m._oc_guard(guard);
  c.m._oc_hands(p.hands);
  if (p.world === 'Ring') c.m._oc_ring_wind(p.windSeed, p.wind);
  c.read();
  if (c.s.auto !== AUTO.off) c.auto(AUTO.off);
  if (c.s.auto !== AUTO.off || c.tv.hands !== p.hands || c.guard.on !== guard) throw Error('Control mode mismatch');
  const city = new CityGuard();
  if (p.world === 'Ring') city.world = makeAirspace();
  else {
    if (!field) {
      field = new Standing({}, [START.lat, START.lon]);
      field.set(noiseBlocks(64), 1, 2600);
    }
    city.dfw = new DfwGuard(field);
    city.dfw.ready();
  }
  if (!(city.world ?? city.dfw.world).native) throw Error('A WebAssembly airspace module is required');
  return city;
}

function observation(c, p, prev) {
  const { s, deck: d, ringAir: a, tv } = c;
  const common = { sas: s.sas, gear: !!s.gear, onGround: !!s.onGround, massKg: s.mass, propKg: s.prop,
    nearM: null,
    throttle: s.throttle, ratesDps: [tv.pitchRate, tv.rollRate, tv.yawRate] };
  if (p.world === 'Ring') return { ...common, onDeck: !!d.onDeck, posM: [d.sectorS, d.c, d.height],
    velMps: [d.along, d.across, d.vertical], attitudeDeg: [d.heading, a.pitch, a.bank], airspeedMps: a.airspeed,
    windMps: [a.windAlong, a.windAcross, a.windUp], setMps: [d.setAlong, d.setAcross, d.setVertical] };
  const posM = [s.siteE, s.siteN, s.siteU];
  return { ...common, posM, toEastTowerM: [east.s - s.siteE, east.c - s.siteN, east.h - s.siteU],
    velMps: prev ? posM.map((x, j) => (x - prev.posM[j]) / DT) : null,
    attitudeDeg: [s.hdg, s.pitch, s.roll], altM: s.alt, vsMps: s.vs, airspeedMps: s.tas };
}

function goalTick(c, city, p, i) {
  const { s, deck: d } = c;
  if (city.active || c.guard.flying || s.auto !== AUTO.off) return false;
  if (p.type === 'tower') return i >= p.releaseTick && s.onGround && s.tas < 0.4 && s.siteN < -1400;
  if (p.type === 'turn') return i >= p.releaseTick && !d.onDeck && d.height > 10 && d.height < 300 &&
    Math.abs(d.c) < 460 && Math.abs(d.vertical) < 15;
  if (p.type === 'takeoff') return !s.onGround && !s.gear && s.siteN < -2200 && s.alt > 120 && s.vs > 0;
  return s.siteN > 4800 && s.alt > 35 && s.vs > 0;
}

function episode(c, p, guard, emit) {
  const city = begin(c, p, guard), h = handsFor(c.s, c.deck, SAS);
  const id = p.index + '-' + (guard ? 'on' : 'off'), start = c.s.t;
  let obs = observation(c, p), input, decision;
  const first = JSON.stringify([obs, h]);
  emit({ kind: 'start', id, guard, scenario: p, clockS: start, obs, initialRequest: request(p, h, 0) });
  const controls = c.controls, step = c.step;
  // Intercept only the public page-to-core boundary. The v6 guard can still
  // override a submitted command. Its status and actual state follow the tick.
  c.controls = function(hands) { input = { ...hands }; return controls.call(this, hands); };
  c.step = function(n, bankController = false) {
    if (n !== 1 || decision) throw Error('Expected exactly one flight tick');
    const hazard = city.dfw?.risk ?? city.avoid;
    decision = { submitted: input, sas: this.s.sas, webActive: city.active, threat: hazard?.id ?? null };
    return step.call(this, n, bankController);
  };
  let closest = null, nearestEast = null, held = 0, ticks = 0, records = 0, previous = '';
  let status = 'inconclusive', reason = 'step_limit';
  const limit = maxSteps ?? p.budget;
  try {
    for (let i = 0; i < limit; i++) {
      const pilot = request(p, h, i);
      decision = null;
      c.controls(pilot);
      city.step(c, pilot, 1);
      const collision = city.hit || c.s.crashed;
      if (!decision && !collision) throw Error('No tick and no collision');
      if (decision) ticks++;
      if (Math.abs(c.s.t - start - ticks * DT) > 1e-6) throw Error('Flight clock discontinuity');
      if (c.guard.on !== guard) throw Error('Guard permission changed');
      const next = observation(c, p, decision ? obs : null);
      const native = { flying: !!c.guard.flying, doing: c.guard.doing, saves: c.guard.saves };
      if (!guard && (decision?.webActive || native.flying)) throw Error('Unexpected intervention with guard disabled');
      if (p.world === 'DFW') {
        const ne = city.dfw.world.nearest(next.posM, 250);
        next.nearM = ne?.metres ?? null;
        if (ne && (!closest || ne.metres < closest.metres)) closest = { ...ne, tick: ticks };
        const m = Math.hypot(c.s.siteE - east.s, c.s.siteN - east.c);
        if (!nearestEast || m < nearestEast.metres) nearestEast = { metres: m, tick: ticks };
      } else {
        next.nearM = Number.isFinite(city.clearance) ? city.clearance : null;
        if (city.closest && (!closest || city.closest.metres < closest.metres)) {
          const { id, zone, metres, t } = city.closest;
          closest = { id, zone, metres, tick: Math.round((t - start) / DT) };
        }
      }
      held = goalTick(c, city, p, i) ? held + 1 : 0;
      if (collision) { status = 'failed'; reason = city.hit ? 'contact' : 'native_crash'; }
      else if (held >= (p.type === 'turn' ? 100 : 50)) { status = 'completed'; reason = p.goal; }
      const terminal = status !== 'inconclusive' || i === limit - 1;
      const flags = JSON.stringify([pilot, decision?.webActive, decision?.threat, decision?.sas, native.flying, native.doing]);
      if (i % stride === 0 || terminal || flags !== previous) {
        emit({ kind: 'step', id, i, tS: i * DT, obs, pilot, decision, native, next, terminal,
          ...(terminal ? { status, reason } : {}) });
        records++;
      }
      previous = flags;
      obs = next;
      if (terminal) break;
    }
  } finally { c.controls = controls; c.step = step; }
  const outcome = { kind: 'episode', id, index: p.index, pairSeed: p.pairSeed, world: p.world, guard,
    status, reason, ticks, records, elapsedS: ticks * DT, hit: city.hit, crashed: !!c.s.crashed,
    closest, nearestEast, webTakes: city.takes, nativeSaves: c.guard.saves, finalHash: c.hash() };
  emit(outcome);
  return { first, outcome };
}

const core = await vessel();
// The shipped plain-JS fallback cannot be inserted as an exported WASM function.
try { new WebAssembly.Table({ element: 'anyfunc', initial: 1 }).set(0, core.m._oc_out); }
catch { throw Error('The flight module must be the WebAssembly build. Check ORBIT_CORE.'); }
const output = resolve(values.out);
const file = openSync(output, 'wx');
const totals = { completed: 0, failed: 0, inconclusive: 0, ticks: 0, records: 0 };
const emit = row => writeFileSync(file, JSON.stringify(row) + '\n', 'utf8');
try {
  emit({ kind: 'run', format, seed, startIndex, count, family, stride, maxSteps, dtS: DT, hashes, node: process.version,
    units: { distance: 'm', time: 's', velocity: 'm/s', attitude: 'deg', rates: 'deg/s', mass: 'kg',
      DFW: 'site east, north, up', Ring: 'sector arc, across, height', controls: 'normalized' } });
  for (let i = startIndex; i < startIndex + count; i++) {
    const p = scenario(i);
    const off = episode(core, p, 0, emit), on = episode(core, p, 1, emit);
    if (off.first !== on.first) throw Error('Paired physical starts differ at scenario ' + i);
    for (const r of [off.outcome, on.outcome]) {
      totals[r.status]++; totals.ticks += r.ticks; totals.records += r.records;
    }
    const pair = { kind: 'pair', index: i, type: p.type, off: off.outcome.status, on: on.outcome.status };
    emit(pair);
    console.log(JSON.stringify(pair));
  }
  emit({ kind: 'end', format, ...totals });
} finally { closeSync(file); }
console.log(JSON.stringify({ output, ...totals }));
