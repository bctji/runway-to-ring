// An independent view of the WebAssembly readouts, in metres. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Beacon27,pose27,track27} from '../src/beacon27.js';
import {blocked27,acousticRange27} from '../src/beacon27-geometry.js';
import {frame24} from '../src/district24-horizon.js';
import {District24} from '../src/district24.js';
import {SCENE} from '../src/scenes-cards.js';
import {DT,RING} from '../src/core.js';
import {sub,scale,cross,dot,unit,length} from '../src/frames.js';
import {viewAxes,overFloor} from '../src/walk-math.js';
import {airAt} from '../src/ring-air.js';
import {start,vessel} from './city-guard-flight.mjs';

const core=await vessel(process.env.ORBIT_CORE||fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url)));
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<=eps,`${a} vs ${b} ±${eps}`);
const same=(a,b,eps)=>near(length(sub(a,b)),0,eps);
const deg=180/Math.PI;
const area=new District24();area.goto('pool');
const frame=frame24('riviera');
const obs={ear:area.view,frame,heading:area.view.yaw,pitch:area.view.pitch};

test('measured Ring position, angular velocity, attitude and through-wind Mach use one native clock',()=>{
  start(core,SCENE.approach);
  const {deck:d}=core;
  const a=pose27(core);
  core.step(1);
  const p=pose27(core),theta=Math.PI/6+d.sectorS/RING.floor;
  same(p.at,overFloor(0,RING.floor*theta,d.c,d.height));
  same(cross(p.fwd,p.up),p.right);
  near(dot(p.right,p.up),0);
  near(dot(p.velocity,p.vertical),d.vertical);
  near(dot(p.velocity,[Math.cos(theta),0,-Math.sin(theta)]),d.along);
  near(p.velocity[1],d.across);
  near(p.mach,core.ringAir.airspeed/airAt(core,d.height,d.c).sound,1e-6);
  core.step(1);
  const b=pose27(core);
  // At 20 ms either side of this instant the chord and the tangent
  // differ only by the second-order term and the step's change of thrust.
  same(scale(sub(b.at,a.at),.5/DT),p.velocity,.1);
  const fresh=pose27(core),hash=core.hash(),o=structuredClone(core.s);
  const redrawn=new Beacon27({core});
  redrawn.frame(0,obs);
  for(let i=0;i<4;i++)redrawn.step();
  same(redrawn.pose.at,fresh.at);
  near(redrawn.track.range,length(sub(b.at,frame.ring(area.view))));
  assert.equal(core.hash(),hash);assert.deepEqual(core.s,o);
  const unknown={...core,s:{...core.s,qw:NaN}};
  assert.equal(pose27(unknown),null);
  assert.equal(pose27({...core,ringAir:{...core.ringAir,open:0}}),null);
  redrawn.dispose();
});

test('turn from a swimmer and from a train passenger, no pan or change to either pose',()=>{
  start(core,SCENE.approach);
  const snapshot=structuredClone(area.s),at=frame.ring({x:obs.ear.x-60,y:obs.ear.y+80,z:obs.ear.z});
  const v={at,inAir:true,sound:340,velocity:frame.vector({x:3,y:-4,z:0})};
  const p=track27(v,{...obs,heading:.1,pitch:-.16});
  near(p.range,100);near(p.bearing,270);near(p.turn,-90-.1*deg);
  near(p.elevation,Math.atan2(80,60)*deg);
  near(p.tilt,p.elevation+.16*deg);near(p.closing,5);
  assert.ok(p.visible&&!p.blocked);
  const x=frame.ring(obs.ear);
  near(p.delay,acousticRange27(v.at,x)/340);
  assert.equal(track27({...v,inAir:false},obs).delay,null,'space cannot carry sound');
  assert.equal(track27({...v,at:[0,0,60000]},obs).reason,'far');
  const ctx={core,home24:{area}},live=new Beacon27(ctx);
  live.frame(0,{ear:area.view,frame});
  near(live.track.pitch,area.view.pitch*deg);
  ctx.xr={active:true,origin:{x:0,y:0,z:0,c:1,s:0},
    pose:{transform:{position:{x:0,y:0,z:0},orientation:{x:Math.sin(.21),y:0,z:0,w:Math.cos(.21)}}}};
  live.frame(0,{ear:area.view,frame});
  near(live.track.pitch,.42*deg);near(live.track.tilt,live.track.elevation-.42*deg);
  const theta=Math.atan2(x[0],x[2]),a=viewAxes(theta,.64,.19);
  const view={eye:x,fwd:a.fwd,lean:a.up},before=structuredClone(view);
  live.walk(0,view);
  const n=unit(sub(live.pose.at,x));
  near(live.track.pitch,.19*deg);
  near(live.track.elevation,Math.asin(-n[0]*Math.sin(theta)-n[2]*Math.cos(theta))*deg);
  near(live.track.range,length(sub(live.pose.at,x)));
  assert.deepEqual(view,before);
  assert.deepEqual(area.s,snapshot);
  live.dispose();
});

test('finite central rays meet the real floor, rim, hub, spokes, yokes and hotels',()=>{
  assert.equal(blocked27([0,0,4800],[0,0,5400]),'floor');
  assert.equal(blocked27([200,100,4800],[200,900,4800]),'rim');
  assert.equal(blocked27([200,100,4800],[200,900,3800]),'');
  assert.equal(blocked27([0,100,4800],[0,-100,-4800]),'hub');
  assert.equal(blocked27([900,0,3000],[-900,0,3000]),'spoke');
  assert.equal(blocked27([900,120,4680],[-900,120,4680]),'yoke');
  assert.equal(blocked27([650,200,3750],[740,250,3790]),'');
  const before=overFloor(0,6678,275,180),behind=overFloor(0,6678,275,2);
  assert.equal(blocked27(before,behind),'building');
  const s=frame.ring(area.view);
  assert.equal(blocked27(s,frame.ring({x:-89,y:165,z:-9})),'','pool observer is inside the terrace envelope');
  // An acoustic ray follows the air even when a visual chord crosses
  // space. Crossing the zero meridian does not add a circumference.
  near(acousticRange27(overFloor(0,-5,0,40),overFloor(0,6,0,40)),11);
});
