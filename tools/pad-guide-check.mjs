// Run from the orbit directory. No renderer or pilot automation in the game.
// The test pilot reads the very targets drawn by the HUD. MIT.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import { built, vessel, start } from '../web/test/city-guard-flight.mjs';
import { SCENE, handsFor } from '../web/src/scenes-cards.js';
import { AUTO, SAS, DT } from '../web/src/core.js';
import { DECK_V } from '../web/src/deck-hud.js';
import { PadDirector, PAD } from '../web/src/pad-guide.js';
import { CityGuard } from '../web/src/city-guard.js';
import { makeAirspace } from '../web/src/airspace.js';
import { Input } from '../web/src/input.js';

const plain = process.argv.includes('--plain');
const file = process.argv.find(s => s.startsWith('--json='))?.slice(7);
const c = await vessel(plain ? resolve('build-web-core/orbit_core_plain.js') : built);
const city = new CityGuard();
city.world = makeAirspace({plain});
assert.equal(city.world.native, !plain);
const round = x => Math.round(x*1e4)/1e4;
const results = [];

// Use the actual Input.key + Input.poll path. Only event registration is
// stubbed and there is no renderer, DOM, storage or physical device.
function keyboard(h) {
  globalThis.window = new EventTarget();
  let input;
  try { input = new Input(new EventTarget()); }
  finally { delete globalThis.window; }
  input.hands = h;
  return (a, tap) => {
    const keys = [a.pitch<0?'w':a.pitch>0?'s':'', a.roll<0?'a':a.roll>0?'d':'',
      a.tx<0?'k':a.tx>0?'i':'', a.ty<0?'j':a.ty>0?'l':'', tap>0?'=':tap<0?'-':'',
      a.throttle===0?'x':''].filter(Boolean);
    for (const key of input.held) if (!keys.includes(key)) input.key({key},false);
    for (const key of keys) if (!input.held.has(key)) input.key({key},true);
    // main.js dispatches X to the pilot lever when the pilot owns the flight.
    for (const cmd of input.poll(DT)) { assert.equal(cmd,'cut'); h.throttle = 0; }
    return keys.join('');
  };
}

function check({ delay = 0, wrong = 0, wind = 1, cadence = 1, taps = false, guard = 1 } = {}) {
  start(c, SCENE.approach, wind, guard);
  city.reset();
  const { s, deck: d } = c;
  // The standard Space / autoland.take handover at the fix, before advancing.
  const up = Math.min(8, Math.max(-8, d.vertical));
  c.auto(AUTO.off); c.sas(SAS.deck);
  const h = handsFor(s, d, SAS);
  h.throttle = .5 + (Math.abs(up) < .2 ? 0 : Math.sign(up) * (.06 + Math.abs(up)*.055));
  const director = new PadDirector(), history = [], phases = new Set(), queue = [];
  const pilot = taps ? keyboard(h) : null;
  let request = {...h};
  const t0 = s.t;
  let maxCross = 0, maxGlide = 0, tap = 0, lock = 0, prev = '';
  for (let j=0; j<8000; j++) {
    assert.equal(s.auto,AUTO.off);
    assert.equal(s.sas,SAS.deck);
    assert.equal(c.guard.on,guard);
    assert(Math.abs(s.t-t0-j*DT)<1e-6);
    if (city.hit || city.active || c.guard.flying || s.crashed) throw Error(JSON.stringify({
      j, hit:city.hit, active:city.active, guard:c.guard, crashed:s.crashed, height:d.height, off:d.c, arc:d.sectorS, dt:s.t-t0 }));
    if (d.onDeck) break;
    if (j%cadence === 0 && !d.tdT) {
      const before = { ...h }, hash = c.hash();
      const cue = director.sample(c,h);
      assert.deepEqual(before,h); assert.equal(c.hash(),hash);
      assert(cue, 'lost cues at tick '+j);
      phases.add(cue.phase);
      queue.push({ at:j+delay, command:{...cue.aim} });
      maxCross = Math.max(maxCross, Math.abs(d.c));
      if(cue.phase==='Approach' || cue.phase==='Brake') maxGlide = Math.max(maxGlide, Math.abs(cue.glide));
    }
    if (queue.length && j>=queue[0].at) {
      const {command:a} = queue.shift();
      request = a;
      // In keyboard cases tap =/− at the game's 60%/s for 100 ms, wait
      // for another look. X closes the lever immediately on the final cue.
      if (taps && a.throttle>0) {
        if (j>=lock && Math.abs(a.throttle-h.throttle)>.038) {
          tap = 5*Math.sign(a.throttle-h.throttle); lock = j+delay+12;
        }
      }
    }
    if (j>=3100 && j<3100+Math.abs(wrong)) request.ty=Math.sign(wrong);
    const keys = pilot ? pilot(request,tap) : '';
    if (!pilot) Object.assign(h,request);
    tap -= Math.sign(tap);
    const control = [...[h.pitch,h.roll,h.tx,h.ty,h.throttle].map(round),keys];
    if (control.join(',') !== prev) {history.push([j,...control]);prev=control.join(',');}
    c.controls(h);
    city.step(c,h,1);
  }
  const result = { delay, wrong, wind, cadence, taps, guard, t:round(s.t-t0), phases:[...phases],
    maxCross:round(maxCross), maxGlide:round(maxGlide), saves:c.guard.saves, cityTakes:city.takes, pad:d.tdPad+1,
    verdict:d.tdVerdict, off:round(d.tdOff), drift:round(d.tdDrift), sink:round(d.tdSink), tilt:round(d.tdTilt),
    prop:round(s.prop), onDeck:d.onDeck, hash:c.hash(), changes:history.length };
  console.log(JSON.stringify(result)); results.push({...result,history});
  assert.equal(d.tdVerdict, DECK_V.landed);
  assert.equal(d.tdPad, PAD);
  assert.equal(d.onDeck,1);
  assert(!city.takes && !c.guard.saves && !s.crashed);
  assert(!wrong || maxCross > 2);
  assert.deepEqual([...phases],['Approach','Brake','Capture','Touchdown']);
}

check();
if(!plain || process.argv.includes('--all')){
  check({delay:20, cadence:5, taps:true});
  check({delay:20, cadence:5, taps:true, wrong:400, wind:3});
  check({delay:30, cadence:5, taps:true, wrong:-350, wind:2});
  check({delay:24, cadence:4, taps:true, wind:0, guard:0});
}
if(file) writeFileSync(file, JSON.stringify({plain,dt:DT,order:['tick','pitch','roll','tx','ty','throttle','heldKeys'],results},null,2),{flag:'wx'});
console.log('PASS',results.length,'Pad 2 approaches');
