// No display or flight writes. Full physical checks live in tools/pad-guide-check.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTO, SAS } from '../src/core.js';
import { PadDirector } from '../src/pad-guide.js';
import { pilotHint, stickCue } from '../src/pad-guide-panel.js';

const neutral = Object.freeze({pitch:0,roll:0,yaw:0,tx:0,ty:0,gear:true,throttle:.5});
const make = (d={},s={}) => ({
  deck: {along:0, across:0, vertical:0, heading:180, setAlong:0, setAcross:0, sectorS:0, c:0, height:20, ...d},
  s: {auto:AUTO.off,sas:SAS.deck,ringRange:4990,gear:1,t:10,throttle:.44,...s}, ringAir:{open:1},guard:{flying:0},
});
const cue = (d, h=neutral) => new PadDirector().sample(make(d),h);

test('Pilot and target remain separate, with the expected directions in nose axes', () => {
  const h = Object.freeze({...neutral,roll:.5});
  const g = cue({sectorS:400,along:-15,setAlong:-9,setAcross:-5,height:42},h);
  assert.equal(g.aim.pitch,-1);
  assert.equal(g.aim.roll,0);
  assert.deepEqual(g.hand,h);
  assert.match(stickCue(g),/W/);
  assert.match(pilotHint(g),/Raise|Lower/);
  assert.equal(cue({sectorS:5}).aim.tx,1);
  assert.equal(cue({sectorS:-5}).aim.tx,-1);
  assert.equal(cue({c:4}).aim.ty,1);
  assert.equal(cue({c:-4}).aim.ty,-1);
  assert.equal(cue({c:4,heading:0}).aim.ty,-1);
  assert.equal(cue({c:32}).aim.roll,1);
  assert.equal(cue({c:-32}).aim.roll,-1);
  assert.match(pilotHint(cue({}, {...neutral,gear:false})),/Lower the gear/);
  assert.match(pilotHint(cue({}, {...neutral,yaw:1})),/Release yaw/);
});

test('Coasting anticipates translation and retains a pause without winding up', () => {
  const d = {sectorS:3,along:-1.5,setAlong:-1.2};
  const g = cue(d);
  assert(!g.aim.pitch && !g.aim.tx);
  const fd = new PadDirector();
  const core = make();
  const first = fd.sample(core,neutral);
  for(let i=0;i<500;i++) assert.deepEqual(fd.sample(core,neutral),first);
  const moved = fd.sample(core,{...neutral,tx:1});
  assert.equal(moved.hand.tx,1);
  assert.deepEqual(moved.aim,first.aim);
  assert(!moved.down);
  core.s.t+=5;
  assert(!fd.sample(core,neutral).down);
});

test('Require a stable capture, then release descent advice if the pilot moves away', () => {
  const fd = new PadDirector();
  const c = make({sectorS:1.85,c:1.85});
  for(let j=0;j<33;j++) {
    c.s.t+=.02;
    assert.equal(fd.sample(c,neutral).aim.throttle,.5);
  }
  c.s.t+=.04;
  const down = fd.sample(c,neutral);
  assert.equal(down.aim.throttle,0);
  assert.equal(down.phase,'Touchdown');
  assert.match(pilotHint(down),/Press X/);
  c.s.t+=.02; c.deck.c=5;
  assert.equal(fd.sample(c,neutral).aim.throttle,.5);
  c.s.t=0;
  assert(!fd.sample(c,neutral).down);
});

test('No hand target through an incompatible mode, contact, bad telemetry or guard intervention', () => {
  const fd = new PadDirector();
  for(const c of [make({}, {auto:AUTO.autoland}), make({}, {sas:SAS.hold}), make({}, {crashed:1}),
    make({onDeck:1}), make({tdT:9,tdVerdict:1}), make({sectorS:4200}), make({c:260}), make({along:NaN}),
    {...make(),guard:{flying:1}}, {...make(),ringAir:{open:0}}]) assert.equal(fd.sample(c,neutral),null);
  assert.equal(fd.sample(make(),{...neutral,pitch:NaN}),null);
});
