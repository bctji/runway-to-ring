import test from 'node:test';
import assert from 'node:assert/strict';
import {District24,restoreVisit24} from '../src/district24.js';
import {toFloor26,toLocal26,place26,leaving26,arrival26,approach26} from '../src/threshold26.js';
import {STOPS26} from '../src/line26-plan.js';
import {Journey26} from '../src/journey26.js';
import {direction26,destinations26,inspect26,route26} from '../src/way26.js';
import {words26} from '../src/journey26-words.js';
import {frame24} from '../src/district24-horizon.js';
import {WHERE,WALK,USE} from '../src/walk-core.js';
import {viewAxes} from '../src/walk-math.js';
import {RING} from '../src/core.js';
import {PAD} from '../src/visit-plan.js';
import {setLocale} from '../src/i18n/registry.js';
const {PI,sin,cos,hypot}=Math;
const close=(a,b=0,tol=.00001)=>assert(Math.abs(a-b)<tol,[a,b,tol].join(' '));
const distance=(a,b)=>hypot(...a.map((x,i)=>x-b[i]));
const id='homestead',road={x:-54.55,y:-.057,z:-10.5,yaw:-PI/2,pitch:0};
const lobby={x:-1.4,y:0,z:-20.657,yaw:0,pitch:0};

test('eye position, gaze and location are continuous between both tangent sites and the live floor',()=>{
  const a=new District24();
  for(const [key,p] of [[id,road],['riviera',lobby]]){
    assert(a.arrive26({id:key,p}));assert.equal(approach26(a),1);
    const q=toFloor26(key,p),theta=q.s/RING.floor,frame=frame24(key);
    const eye=frame.ring(a.view),r=RING.floor-WALK.eye;
    close(distance(eye,[r*sin(theta),q.c,r*cos(theta)]));
    for(const yaw of [-3,-1.57,-.87,0,.21,1.8,3.01])for(const pitch of [-1.2,-.03,.72]){
      const u=toFloor26(key,{...p,yaw,pitch}),v=toLocal26(key,u,u);
      for(const k of ['x','z','y'])close(p[k],v[k]);
      close(yaw,v.yaw);close(pitch,v.pitch);
      const f=frame.vector({x:sin(yaw)*cos(pitch),y:sin(pitch),z:-cos(yaw)*cos(pitch)});
      close(distance(f,viewAxes(theta,u.heading,u.pitch).fwd))
    }
  }
});

test('explicit return to a floor walk cannot re-enter a site on frozen walking momentum',()=>{
  const o={...toFloor26('riviera',{...lobby,z:-20.54}),ground:true,open:1,craft:1,h:0,speed:3.9};
  const v={on:true,core:{o},look:{heading:Math.PI,pitch:0}};
  let opened=0;
  const c={input:{held:new Set()},core:{s:{t:42}},home24:{visitable:true,open(){opened++;return true}},walk:{v,ringLine:{}}};
  const j=c.journey26=new Journey26(c);
  j.closed({foot:true},false);
  assert(!j.enter(v));o.speed=.001;assert(!j.enter(v));assert.equal(opened,0);
  o.s+=.55;assert(!j.enter(v));o.s-=.55;assert(j.enter(v));assert.equal(opened,1)
});

test('walking under the wing reads only the near-side sensors, keeping old and unknown signals distinct',()=>{
  setLocale('en');
  const g={tick:0,schema:1,fault:0,battery:.87,feed:[220,245],sensors:[true,true],
    legs:[.5,.81,.62].map((pos,i)=>({pos,locked:false,valid:true,force:1000*(i+2)})),
    heat:[0,0,0,284,306],flux:[0,0,0,720,2500]};
  const ctx={core:{s:{t:0,prop:2601,mass:30030},systems:g,cabin13:{valid:true,kpa:101.32}},journey26:{page:1}};
  const o={s:PAD-3,c:-3.6,craftS:PAD,craftC:0,craftTurn:0,craft:1};
  const read=page=>{ctx.journey26.page=page;return inspect26(ctx,o,words26())};
  assert.match(read(1),/Left main 81%.*3.0 kN/);
  assert.match(read(2),/284 K.*0.7 kW/);
  assert.match(read(3),/87%.*220 V/);
  assert.match(read(4),/101.3 kPa.*30030 kg/);
  o.craftTurn=Math.PI;
  assert.match(read(1),/Right main 62%.*4.0 kN/);
  assert.match(read(2),/306 K.*2.5 kW/);
  assert.match(read(3),/245 V/);
  o.s=PAD-10;assert.match(read(1),/Nose gear 50%/);
  ctx.core.s.t=.02;
  for(const k of [0,1,2,3,4])assert.match(read(k),/No reading/);
  assert(!read(4).includes('101.3'));assert(read(4).includes('30030 kg'));
  o.c=20;assert.equal(read(1),'')
});

test('in-car locks are independent of the clock, survive loss of input and cannot start an unrelated activity',()=>{
  const c={home24:{},walk:{ringLine:{}},xr:{foot:{mode:'walk'}}};
  const j=c.journey26=new Journey26(c);
  const v=c.walk.v={on:true,core:{o:{...STOPS26.homestead,craft:1,open:1,ground:1,breath:1,where:WHERE.floor}},
    warp:1,look:{heading:0,pitch:0}};
  j.line={active:true,trip:{dock:50,elapsed:20},canBoard:()=>true,destination:'gateway',elapsed:20,
    pose:{h:61.3,speed:102},status:()=>({line:'Gateway',hint:'Travel'})};
  assert.deepEqual(j.choices(v),[]);assert.equal(j.enter(v),false);
  assert.equal(j.guide(v).height,61);
  j.faster(v);assert.equal(v.warp,4);j.faster(v);assert.equal(v.warp,12);
  j.faster(v);assert.equal(v.warp,1);
  j.line.trip.elapsed=50;j.faster(v);assert.equal(v.warp,1);
  j.line.active=false;v.core.o.aboard=1;
  c.home24.active=true;assert.equal(j.guide(v),null)
});

test('entry and exit need real movement past separate thresholds, with no immediate round trip',()=>{
  const a=new District24();
  for(const [key,p] of [[id,road],['riviera',lobby]]){
    assert(a.arrive26({id:key,p}));
    assert(!leaving26(a,{}));assert(!leaving26(a,{forward:-1}));
    assert(leaving26(a,{forward:1}));
    const u=toFloor26(key,p);assert.equal(arrival26(u,u),null);
    if(key===id)u.c+=.2;else u.s-=.2;
    const q=arrival26(u,u);assert.equal(q.id,key);
    assert(a.arrive26(q));assert(!leaving26(a,{forward:1}));
    const state=restoreVisit24(JSON.stringify(a.s));assert(state);
    assert.equal(state.location,key)
  }
});

test('wet ground, unsupported floor and rejected capsule never move the walker or overwrite controls',()=>{
  const requests=[],o={s:11,c:12},core={o,put:()=>false,controls:()=>assert.fail()};
  const plan={groundAt:()=>0,wetAt:()=>0},land={plan,round:(s,c)=>requests.push([s,c])};
  const v={core,land,look:{heading:1}};
  const p=toFloor26(id,road);
  assert.equal(place26(v,p),false);assert.equal(requests.length,0);
  plan.wetAt=()=>-4;plan.groundAt=()=>NaN;assert(!place26(v,p));assert.equal(requests.length,0);
  plan.groundAt=()=>0;assert(!place26(v,p));assert.deepEqual(requests,[[p.s,p.c],[11,12]]);
  assert.deepEqual(v.look,{heading:1});assert.deepEqual(o,{s:11,c:12})
});

test('property and local time persist, each simulation step charged once on the public path',()=>{
  const a=new District24();a.goto('foyer');assert(a.command('front'));
  a.s.water=false;
  a.s.house.pc=true;
  assert(a.arrive26({id,p:road}));
  const v={on:false},c={walk:{v,ringLine:{}},home24:{active:false}};
  const j=new Journey26(c);j.away=a;
  for(const n of [0,1,1,5,7,11,50])j.after(v,n);
  close(a.s.time,1.5);close(a.s.house.travel.front,1);
  c.home24.active=true;j.after(v,100);close(a.s.time,1.5);
  const old=a.s.house;
  assert(a.arrive26({id:'riviera',p:lobby}));assert(a.arrive26({id,p:road}));
  assert.equal(old,a.s.house);assert.equal(a.s.water,false);assert(a.s.house.doors.front);
  assert(a.s.house.pc);assert(!a.pc);
});

test('all three languages, same stops, directional turn, controller destinations and live gear',()=>{
  const o={s:PAD,c:0,craftS:PAD,craftC:0,craftTurn:0,craft:1,where:WHERE.floor,
    ground:1,h:0,open:1,use:USE.board};
  const g={tick:329,schema:1,sensors:[1,0],legs:[1,1,0].map(locked=>({locked,valid:1}))};
  const c={core:{s:{t:6.58,prop:3680},systems:g}};
  const v={core:{o},ctx26:c,look:{heading:1}};
  const a=new District24();assert(a.arrive26({id,p:road}));
  const results=[];
  for(const lang of ['zh-Hans','es','en']){
    setLocale(lang);const w=words26();
    assert.match(direction26(a,false),/↑/);
    const route=route26(v,'gateway',false,.25);
    results.push([route.bearing,route.range]);assert.equal(route.action,w.aboard);
    assert.match(route.inspect,/2\/3/);assert.match(route.inspect,/3680 kg/);
    for(const key of Object.keys(STOPS26)){
      const list=destinations26(key);assert.equal(new Set([...list,key]).size,3);
      assert(list.every(x=>w[x]&&x!==key))
    }
  }
  assert.deepEqual(results,[results[0],results[0],results[0]]);
  g.tick--;assert.match(inspect26(c,o,words26()),/No reading/);
  g.tick++;g.fault=64;assert.match(inspect26(c,o,words26()),/No reading/);
  o.craft=0;assert.equal(inspect26(c,o,words26()),'')
});
