import test from 'node:test';
import assert from 'node:assert/strict';
import {exitReason11,tileEnabled,seatOrigin} from '../src/xr-seat.js';
import {FootSession11,walkLock11} from '../src/xr-foot11.js';
import {LiftButton11,liftFace11,touchPoint11} from '../src/xr-lift11.js';
import {NO,PLACE,USE,WHERE} from '../src/walk-core.js';
import {FOUND,GATEWAY,CAR} from '../src/visit-plan.js';
import {viewAxes} from '../src/walk-math.js';
import {dot,sub} from '../src/frames.js';
import {XREva16} from '../src/xr-eva16.js';
import {pose} from './xr-pilot08-fixture.mjs';
import {vessel,start} from './city-guard-flight.mjs';
import {SCENE} from '../src/scenes-cards.js';

test('Exit aircraft is a parked flight action, independent of Exit VR and the film',()=>{
  const xr={menu:true,review:{active:false}};
  let result=NO.none;
  const ctx={walk:{},core:{s:{auto:0,throttle:0},ringAir:{open:1},deck:{onDeck:1},
    m:{_oc_walk_refusal:place=>{assert.equal(place,PLACE.craft);return result;}}}};
  const can=()=>tileEnabled('step-out',ctx,xr);
  assert(can());
  for(const [object,key,value] of [[xr,'menu',false],[xr.review,'active',true],[ctx.core.s,'throttle',.001],
    [ctx.core.s,'auto',7],[ctx.core.s,'crashed',1],[ctx.core.deck,'onDeck',0],[ctx.core.ringAir,'open',0],
    [ctx,'cityGuard',{hit:{}}],[ctx,'direct07',{active:true,j:{finished:false}}]]){
    const prior=object[key];object[key]=value;assert(!can(),key);assert(tileEnabled('leave',ctx,xr));object[key]=prior;
  }
  for(result of [NO.air,NO.drive,NO.craft,NO.place])assert(!can());
});

test('native ground predicate rejects a final approach and accepts the actual shutdown',async()=>{
  const core=await vessel(),ctx={core,walk:{}};
  start(core,SCENE.approach);
  assert(exitReason11(ctx));
  core.step(3600);
  assert.equal(core.deck.onDeck,1);
  const h=core.hash();assert.equal(exitReason11(ctx),'');assert.equal(core.hash(),h);
});

const hand=()=>({axes:[0,0],squeeze:false,rawSqueeze:false,source:{},ray:null});
const setup=()=>{
  const ctx={state:{},sound:{on:false},walk:{visit:{}}},left=hand(),right=hand();
  const xr={ctx,left,right,pose:pose(),origin:seatOrigin(pose().transform)};
  const calls=[],v={look:{heading:.2,pitch:0},debt:0,core:{o:{open:0}},arrival:{
    audio:{stop(){}},track:null,ready:true,clock:{duration:50,track:{id:'a'},playing:false},items:[{id:'a'},{id:'b'}],
    action(...args){calls.push(args);if(['play','arrival','full','pass','again'].includes(args[0]))this.clock.playing=true;}
  }};
  const foot=Object.assign(Object.create(FootSession11.prototype),{xr,ctx,v,suit:new XREva16(xr),mode:'walk',turn:'snap',
    lift:{ready:true,contact:()=>false},stride:{reset(){}},nav:true});
  return {xr,ctx,left,right,foot,v,calls};
};
test('tracking recovery requires both neutral controllers and a deliberate resume',()=>{
  const {foot,xr,left,right}=setup();
  foot.interrupt('Tracking paused');xr.menu=true;
  assert.equal(foot.mode,'pause');
  left.axes[0]=.6;assert(walkLock11(xr));foot.modeTo('walk',1);assert.equal(foot.mode,'pause');
  foot.read({primary:true},{},2);assert.equal(foot.mode,'pause');
  left.axes[0]=0;right.rawSqueeze=true;assert(walkLock11(xr));right.rawSqueeze=false;
  xr.left=null;assert(walkLock11(xr));xr.left=left;
  assert.equal(walkLock11(xr),'');
  assert.equal(foot.mode,'pause');foot.read({}, {secondary:true},2);
  assert.equal(foot.mode,'walk');assert(!xr.menu);
});
test('on-foot A and X use distinct routes and never command the aircraft',()=>{
  const {foot,xr,calls}=setup();
  foot.read({}, {primary:true},0);assert(foot.use);
  foot.read({primary:true},{},1);assert.equal(foot.mode,'watch');assert(!foot.use);
  foot.act('next',null,2);foot.act('seek',.25,3);foot.act('lead-30',null,4);
  assert.deepEqual(calls,[['select','b'],['seek',12.5],['arrival',30]]);
  assert.equal(foot.mode,'walk');
  foot.read({}, {thumb:true},5);
  assert.equal(calls.at(-1)[0],'play');
  foot.read({}, {secondary:true},6);
  assert.equal(foot.mode,'pause');assert(xr.menu);
});
test('the wall switch moves with the car and must be released between presses',()=>{
  const button=Object.assign(Object.create(LiftButton11.prototype),{ready:false});
  const h=FOUND.height,th=(GATEWAY.s+CAR.x)/5000,heading=Math.PI/2;
  const eye=liftFace11(h).map((x,k)=>x-(k===1?.52:0));
  const o={where:WHERE.floor,ground:1,open:1,use:USE.nothing,upTheta:th,h,s:GATEWAY.s+CAR.x,c:GATEWAY.c+.65,
    eyeX:eye[0],eyeY:eye[1],eyeZ:eye[2]};
  const axes=viewAxes(th,heading,0),d=sub(liftFace11(h),eye);
  const tip=[dot(d,axes.right),dot(d,axes.up),-dot(d,axes.fwd)];
  assert(Math.hypot(...sub(touchPoint11(o,heading,tip),liftFace11(h)))<1e-8);
  assert(!button.contact(o,heading,tip,0));
  assert(!button.contact(o,heading,[0,0,0],5));
  assert(button.contact(o,heading,tip,7));
  assert(!button.contact(o,heading,tip,9));
  assert(Math.abs(Math.hypot(...sub(liftFace11(18),liftFace11(h)))-(18-h))<1e-6);
});
