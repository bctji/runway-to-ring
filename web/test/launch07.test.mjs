// Readout contract and authority checks for 17C through insertion. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { AUTO, DT, SAS } from '../src/core.js';
import { GOAL } from '../src/fd-goal.js';
import { FD_PH as PH } from '../src/fd-hud.js';
import { LaunchGuide, launchKeys, shapeLaunchKeys } from '../src/launch07.js';
import { built } from './city-guard-flight.mjs';
import { why } from './three-here.mjs';

const h = Object.freeze({pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0,throttle:0,brake:1,gear:true});
const sample = (s={},f={}) => ({
  s:{ t:0, sas:SAS.hold, auto:AUTO.off, mass:60000, prop:30000, window:20, onGround:1, airLaw:1, crashed:0,
    pitch:0, roll:0, hdg:180.3, tas:0, alt:2.9, vs:0, vorb:390, throttle:0,
    fdOn:1, fdValid:0, fdPhase:PH.none, fdPitch:0, fdBank:0, fdThrottle:0, ...s },
  fdo:{ goal:GOAL.pad, yaw:0, ...f }, guard:{ on:1, flying:0 }, tv:{ hands:0 }
});

test('before the first tick the advisory waits for the launch window',()=>{
  const guide = new LaunchGuide(), c=sample(), snapshot=structuredClone(c);
  const cue=guide.sample(c,h);
  assert.equal(cue.label,'Hold');
  assert.deepEqual(cue.aim,h);
  assert.deepEqual(c,snapshot);
  assert.strictEqual(guide.sample(c,h),cue);
  assert.equal(cue.end,false);
  assert.equal(cue.targetSpeed,95);
  Object.assign(c.s,{ t:19,window:1,fdPhase:PH.hold,fdValid:1 });
  assert.deepEqual(guide.sample(c,h).keys,['=','B']);
  assert.equal(new LaunchGuide(.3).sample(c,h).aim.brake,1);
  assert.equal(new LaunchGuide(1.2).sample(c,h).aim.brake,0);
  c.s.t=18;
  assert.equal(guide.sample(c,h),null);
});

test('crew, guard, incompatible modes and invalid data clear same-tick cues',()=>{
  const guide=new LaunchGuide(), c=sample({t:1,fdPhase:PH.hold,fdValid:1});
  for(const [k,v] of Object.entries({auto:AUTO.crew,sas:SAS.deck,fdOn:0,fdValid:0,crashed:1,tas:NaN,fdPitch:Infinity,prop:0})) {
    assert(guide.sample(c,h));
    assert.equal(guide.sample({...c,s:{...c.s,[k]:v}},h),null,k);
  }
  assert.equal(guide.sample(c,h,NaN),null);
  assert.equal(guide.sample({...c,guard:{flying:1}},h),null);
  assert.equal(guide.sample({...c,tv:{hands:1}},h),null);
  assert.equal(guide.sample({...c,tv:{hands:2}},h).aim.brake,1);
  assert.equal(guide.sample({...c,hover:{on:1}},h),null);
  assert.equal(guide.sample({...c,fdo:{...c.fdo,goal:GOAL.home}},h),null);
});

test('the rotate countdown follows measured airspeed and stops on braking',()=>{
  const guide=new LaunchGuide(.6), c=sample({fdPhase:PH.roll,fdValid:1,fdThrottle:.6});
  const rolling={...h,throttle:.6,brake:0};
  let o;
  for(let j=0;j<=50;j++){
    c.s.t=30+DT*j;c.s.tas=87+5*DT*j;
    o=guide.sample(c,rolling);
  }
  assert(Math.abs(o.secondsToRotate-.6)<.01);
  c.s.t+=DT;c.s.tas+=.1;
  o=guide.sample(c,rolling);
  assert(o.rotate && o.aim.pitch>0);
  c.s.t+=DT;
  assert.equal(guide.sample(c,h).secondsToRotate,null);
});

test('keys have coarse and fine gains and do not capture the hardware stick',()=>{
  const full=Object.freeze({...h,pitch:1,roll:-1,yaw:1,throttle:.53});
  const keys=(...k)=>new Set(k);
  assert.deepEqual(shapeLaunchKeys(full,keys('s','a','e'),true),{...full,pitch:.25,roll:-.2,yaw:.2});
  assert.deepEqual(shapeLaunchKeys(full,keys('ArrowDown','ArrowLeft','e'),false),{...full,pitch:.025,roll:-.05,yaw:.05});
  assert.equal(shapeLaunchKeys(full,keys('s','ArrowDown'),false).pitch,.25);
  assert.deepEqual(shapeLaunchKeys(full,keys(),true),full);
  assert.deepEqual(launchKeys({...h,pitch:.25,throttle:1,brake:0},h,true),['s','z','b']);
  assert.deepEqual(launchKeys({...h,pitch:-.02},{...h,pitch:-.025},false),['ArrowUp']);
  assert.deepEqual(launchKeys({...h,pitch:-.02},h,false),[]);
});

test('delayed held keys take off from rest and finish the burn under both guards',
  {skip:why || !existsSync(built)},async t=>{
    const {start}=await import('../../tools/launch07.mjs');
    const {result:r,core}=await start({keys:true});
    t.diagnostic(JSON.stringify(r));
    assert.equal(r.status,'orbit');
    assert.equal(r.saves+r.takes,0);
    assert.equal(core.s.auto,AUTO.off);
    assert.equal(core.s.throttle,0);
    assert.equal(core.guard.on,1);
    assert(r.rollAt>18 && r.rotateAt>r.rollAt && r.lift>r.rotateAt && r.gearUp>r.lift && r.cutAt>r.gearUp);
    assert(r.peri>490000 && r.apo<510000 && r.fuel>4000);
    assert(r.minRange>5400 && r.range<50000 && Math.hypot(...r.relV)<15);
    assert(r.keyChanges>0 && r.keyChanges<350);
  });
