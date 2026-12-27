// Real player input through CityGuard, native guard and the 50 Hz craft.
// Integrate direction independently of the practice display and check every lap.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {vessel,start,built} from '../web/test/city-guard-flight.mjs';
import {AUTO,SAS,DT} from '../web/src/core.js';
import {handsFor,SCENE} from '../web/src/scenes-cards.js';
import {makeAirspace} from '../web/src/airspace.js';
import {CityGuard} from '../web/src/city-guard.js';
import {LoopPractice} from '../web/src/loop-practice.js';
import {bodyAxes,dot} from '../web/src/frames.js';
import {floorOf} from '../web/src/ring-fly.js';
const plain=process.argv.includes('--plain'),all=process.argv.includes('--all');
const file=process.argv.find(x=>x.startsWith('--json='))?.slice(7);
const c=await vessel(plain?resolve('build-web-core/orbit_core_plain.js'):built);
const city=new CityGuard();city.world=makeAirspace({plain});
assert.equal(city.world.native,!plain);
const round=x=>Math.round(x*1e4)/1e4;
const deg=180/Math.PI,unwrap=(a,b)=>(a-b+540)%360-180;
const cases=[];
function exercise(wind,loops){
  start(c,SCENE.loops,wind,1);c.m._oc_tv(0);c.read();city.reset();
  const {deck:d,s}=c,h={...handsFor(s,d,SAS),throttle:1};
  const p=new LoopPractice(c,true),game={core:c,input:{hands:h},cityGuard:city};
  assert.equal(c.m._oc_loop_active(),1);assert(p.waiting(game));h.pitch=wind===2 ? .96 : 1;assert(!p.waiting(game));
  const pointing=()=>{
    const f=floorOf(s,[s.siteE,s.siteN,s.siteU]),a=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
    return {pitch:Math.atan2(dot(a.fwd,f.up),-dot(a.fwd,f.spin))*deg,inv:dot(a.down,f.up)};
  };
  const t0=s.t,baseFuel=s.prop,laps=[],rows=[];let direction=0,travel=0,body=0,pr=pointing().pitch;
  let bottom=999,peak=0,back=0,up=0,down=0,over=false,low=Infinity,fast=0,maxC=0,slow=Infinity,high=0;
  for(let j=1;j<=(loops*700+25);j++){
    const q=[s.qw,s.qx,s.qy,s.qz];c.controls(h);city.step(c,h,1);p.sample(game);
    assert(Math.abs(q[0]*s.qw+q[1]*s.qx+q[2]*s.qy+q[3]*s.qz)>.999);
    const age=s.t-t0,now=pointing(),dir=deg*Math.atan2(d.vertical,-d.along);
    travel+=unwrap(dir,direction);direction=dir;
    body+=unwrap(now.pitch,pr);pr=now.pitch;
    assert(Math.abs(travel-p.path)<1e-6);
    assert(!city.active&&!city.hit&&!c.guard.flying&&!c.guard.hopeless&&!s.crashed);
    assert(s.auto===AUTO.off&&s.sas===SAS.hold&&c.guard.on===1&&c.tv.hands===1&&c.tv.on===0&&c.tv.flying===0&&d.nozzle===0);
    assert(s.ringPitch&&c.m._oc_loop_active()===2);
    assert(c.ringAir.inside&&d.height>35&&d.height<266&&Math.abs(age-j*DT)<1e-6);
    if(d.height>peak){peak=d.height;back=d.along;}
    bottom=Math.min(bottom,d.height);maxC=Math.max(maxC,Math.abs(d.c));
    up=Math.max(up,d.vertical);down=Math.max(down,-d.vertical);
    over||=now.inv>.90;low=Math.min(low,s.throttle);high=Math.max(high,s.throttle);
    fast=Math.max(fast,Math.hypot(d.vertical,d.along));slow=Math.min(slow,Math.hypot(d.vertical,d.along));
    if(j%5===0)rows.push([age,d.sectorS,d.height,d.c,-d.along,d.vertical,travel,body,s.prop,s.throttle,c.guard.on,c.tv.on,+city.active,c.guard.flying,s.auto,d.nozzle].map(round));
    if(p.laps>laps.length){
      const n=p.laps;
      assert.equal(n,laps.length+1);assert(over&&back>18&&up>20&&down>20&&slow>10);
      assert(travel>=360*n&&Math.abs(body-n*360)<9&&low<.25&&high>.85);
      assert(-d.along>25&&Math.abs(d.vertical)<2&&Math.abs(c.ringAir.bank)<20);
      laps.push({n,seconds:round(age),bottom:round(bottom),peak:round(peak),reverseAtTop:round(back),
       path:round(travel),body:round(body),slow:round(slow),fast:round(fast),fuel:round(s.prop),lowDrive:round(low),highDrive:round(high)});
      bottom=999;peak=0;back=0;up=0;down=0;over=false;slow=Infinity;fast=0;low=Infinity;high=0;
    }
  }
  assert.equal(laps.length,loops);assert(!c.guard.saves&&!city.takes);
  const summary={wind,loops,elapsed:round(s.t-t0),lastCrossing:laps.at(-1).seconds,maxC:round(maxC),fuelUsed:round(baseFuel-s.prop),saves:c.guard.saves,takes:city.takes,hash:c.hash()};
  h.pitch=0;c.controls(h);city.step(c,h,1);p.sample(game);
  assert.equal(c.m._oc_loop_active(),0,'center cancels on the next fixed step');
  assert(!c.tv.on&&c.guard.on&&!city.hit&&!s.crashed);
  cases.push({summary,laps,rows});console.log(JSON.stringify(summary));
}
exercise(1,all?10:2);
if(all)for(const w of [0,2,3])exercise(w,3);
for(const change of ['power','roll','yaw','calm','deck','release']){
  start(c,SCENE.loops,1,1);city.reset();
  const h={...handsFor(c.s,c.deck,SAS),throttle:1,pitch:1};
  c.controls(h);city.step(c,h,2);assert.equal(c.m._oc_loop_active(),2);
  if(change==='calm')c.m._oc_hands(2);
  else if(change==='deck')c.sas(SAS.deck);
  else if(change==='release')h.pitch=0;
  else if(change==='power')h.throttle=.65;
  else h[change]=.35;
  c.controls(h);city.step(c,h,1);assert.equal(c.m._oc_loop_active(),0,change);
  assert(c.guard.on&&!c.tv.on);
}
if(file)writeFileSync(file,JSON.stringify({plain,dt:DT,logEvery:5,columns:['elapsed','sectorS','height','across','forward','vertical','travel','pitchTravel','fuel','drive','guard','tv','city','recovery','auto','nozzle'],cases}),{flag:'wx'});
console.log('PASS',cases.length,'exercises and six independent pilot override tests');
