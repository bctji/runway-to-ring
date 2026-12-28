import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {seat,pose,press} from './xr-pilot08-fixture.mjs';
import {EarthWalker14,EarthSession14,planEarth14} from '../src/xr-earth14.js';
import {CELL_RADIUS14,recoveryCell14} from '../src/xr-earth14-cell.js';
import {walkPanel11,walkTargets11} from '../src/xr-walk-panel11.js';
import {WALK} from '../src/walk-core.js';
import {RE,heightOf,dot,add,scale,sub,unit,cross,three,siteAxes} from '../src/frames.js';
import {START} from '../src/core.js';
import {cell13} from '../src/xr-escape13.js';
import {FlightTape08} from '../src/flight-tape08.js';
import {LEVEL,toSite,TO_SHORE} from '../src/sea-level.js';
import {mapFrom} from '../src/range-land.js';
import {airportSites} from '../src/dfw-guard.js';
import {boards,pavement} from '../src/airfield-plan.js';

const close=(a,b,t=1e-7)=>assert(Math.abs(a-b)<=t,`${a} vs ${b}`);
const same=(a,b,t)=>close(Math.hypot(...sub(a,b)),0,t);
const site=(x,y,h=1.2)=>[x,y,Math.sqrt((RE+h)**2-x*x-y*y)-RE];
const cell=(eye=site(0,0),forward=[0,1,0])=>({
  phase:5,cause:0,region:0,clear:true,terminal:true,height:1.2,canopy:1,eye,forward
});
const world=(surface=()=>0,cast=()=>null)=>({
  core:{m:{_oc_surface14:surface}},
  cityGuard:{dfw:{near:()=>true,ready:()=>({cellSweep:cast})}}
});
const joystick=(heading,extra)=>({heading,run:false,fwd:0,right:0,jump:false,...extra});
function walker(ctx=world(),q=cell()){
  const plan=planEarth14(ctx,q);
  assert.equal(plan.reason,'');
  return new EarthWalker14(plan,()=>{});
}

test('only supported dry Earth recovery can start a walk',()=>{
  for(const change of [{phase:6},{region:1},{region:2},{cause:1},{phase:4},{terminal:false},{clear:false},
      {height:35},{eye:[0,0,41.2]},{forward:[0,0,1]},{eye:[0,NaN,0]}]){
    assert(planEarth14(world(),{...cell(),...change}).reason);
  }
  assert.match(planEarth14(world(()=>NaN),cell()).reason,/water/i);
  assert.match(planEarth14(world((x,y)=>y),cell()).reason,/steep/i);
  assert.match(planEarth14(world((x,y)=>Math.hypot(x,y)<1.05?0:NaN),cell()).reason,/way out/i);
  assert.match(planEarth14(world(()=>0,()=>({object:'terminal'})),cell()).reason,/terminal/i);
  assert(planEarth14({},cell()).reason);
});

test('a remote sloped touchdown derives the horizontal from site gravity and the recorded nose',()=>{
  const p=site(1.8e6,1.3e6,1361.2),radial=unit(add(p,[0,0,RE]));
  const ctx=world(x=>1360+.10*(x-p[0]));
  const v=walker(ctx,cell(p,[.5,.4,-.63]));
  const pose=v.pose14(),q=v.floor;
  close(heightOf(pose.eye),q.h+WALK.eye);
  same(pose.up,unit(add(pose.eye,[0,0,RE])));
  assert(dot(pose.up,[0,0,1])<.98);
  close(dot(pose.fwd,pose.up),0);
  same(cross(pose.fwd,pose.up),pose.right);
  same(v.site.frame.at(0,0,1361.2),p);
  assert(dot(v.site.frame.up,radial)>.99999999);
  assert(dot(pose.fwd,unit(sub(p,pose.eye)))>.90);
  close(v.guide14().range,Math.hypot(q.s,q.c,q.h-1360));
  close(v.guide14().bearing,0);
  close(v.guide14(Math.PI/3).bearing,-60);
  const before=v.core.o.h;
  assert(v.step14(2,0,true));
  assert(Math.abs(before-v.core.o.h)>.01);
  close(heightOf(v.eye),v.core.o.h+WALK.eye);
});

test('a blocked first exit rotates around the cell and never skips an obstruction',()=>{
  const blocked=(p,b,r)=>p[1]+r>1.18&&Math.abs(p[0])<.64+r?{object:'fence'}:null;
  const v=walker(world(()=>0,blocked));
  assert(Math.abs(v.floor.c)>.65);
  assert(v.guide14().range<=2.601);
  close(v.guide14().bearing,0);
  const ctx=world(()=>0,(p,b,r)=>Math.abs(Math.hypot(p[0],p[1])-1.20)<r?{object:'rail'}:null);
  assert.match(planEarth14(ctx,cell()).reason,/way out/i);
});

test('both preview and release test the full footprint, headroom, shell and every part of the route',()=>{
  let blocked=false,ditch=false,ledge=false,low=false,casts=0;
  const ctx=world((x,y)=>{
    if(ditch&&Math.abs(x-1.33)<.061)return NaN;
    if(ledge&&y>2.8&&Math.abs(x-1.25)<.12)return .9;
    return 0;
  },(a,b,r)=>{
    casts++;
    if(blocked&&Math.abs(a[0]-1.052)<r&&b[2]+r>1.94)return {object:'awning'};
    if(low&&b[2]>2.3)return {object:'bridge'};
    return null;
  });
  const v=walker(ctx),o=v.core.o,before=JSON.stringify(o);
  assert(v.step14(0,3));
  assert(casts>30);
  for(const delta of [[-4,0],[NaN,0],[0,Infinity],[3,3],[4.01,0]]){
    assert.equal(v.step14(...delta,true),null);
  }
  blocked=true;
  assert.equal(v.step14(0,3,true),null);
  blocked=false;ditch=true;assert.equal(v.step14(0,3),null);
  ditch=false;ledge=true;assert.equal(v.step14(0,3,true),null);
  assert.equal(JSON.stringify(o),before);
  ledge=false;low=true;
  assert.match(v.walk14(.02,joystick(0,{jump:true})),/headroom/i);
  assert.equal(o.jumps,0);
  low=false;
  const next=v.step14(0,3);
  assert.deepEqual(v.step14(0,3,true),next);
  assert.equal(o.walked,0);
  close(o.c,3);
  assert.equal(o.speed,0);
});

test('walking, braking, jumping and sprinting stay stable across headset rates',()=>{
  for(const hz of [30,72,90,120]){
    const v=walker(),o=v.core.o,dt=1/hz;
    let peak=0;
    const idle=joystick(0),drive=joystick(0,{fwd:1,run:true});
    for(let i=0;i<hz*2;i++)v.walk14(dt,drive);
    close(o.speed,WALK.run);
    close(o.s,2.6+6,.001);
    assert.equal(v.step14(1,0,true),null);
    for(let i=0;i<hz;i++)v.walk14(dt,idle);
    close(o.speed,0);
    close(o.walked,8,.001);
    for(let i=0;i<hz;i++){
      v.walk14(dt,{...idle,jump:i===0});
      peak=Math.max(peak,o.h);
      if(i===0)assert.equal(v.step14(1,0,true),null);
    }
    close(peak,1,.005);
    assert(o.ground&&o.jumps===1);
    close(o.h,0);close(o.t,4);
    for(let i=0;i<hz*4;i++)v.walk14(dt,{...drive,fwd:-1});
    assert(o.s>=CELL_RADIUS14+WALK.radius&&o.s<1.12);
    const last=JSON.stringify(o);
    for(const gap of [NaN,-1,0,.6])v.walk14(gap,drive);
    assert.equal(JSON.stringify(o),last);
  }
});

test('E-01 hardware stays inside its contact footprint and releases all graphics resources',()=>{
  for(const canopy of [0,1]){
    const model=recoveryCell14({canopy}),scene=new Scene(),resources=[];
    scene.add(model.group);
    let disposed=0;
    model.group.traverse(o=>{
      if(!o.geometry)return;
      resources.push(o.geometry,o.material);
      for(const r of [o.geometry,o.material])r.addEventListener('dispose',()=>disposed++);
      if(o.name.includes('Contact'))return;
      const p=o.geometry.attributes.position;
      const a=new Vector3();
      for(let i=0;i<p.count;i++){
        a.fromBufferAttribute(p,i).add(o.position);
        assert(Math.hypot(a.x,a.z)<CELL_RADIUS14);
        assert(a.y>=0&&a.y<=2);
      }
    });
    const beacon=model.group.getObjectByName('E-01 · Locator').material;
    const before=beacon.color.clone();
    model.update(630);assert(!before.equals(beacon.color));
    model.dispose();
    assert.equal(disposed,resources.length);assert.equal(scene.children.length,0);
  }
});

function canvas(){
  return {text:[],clearRect(){this.text=[];},beginPath(){},roundRect(){},fill(){},stroke(){},closePath(){},
    fillRect(){},lineTo(){},moveTo(){},arc(){},createLinearGradient(){return {addColorStop(){}};},
    fillText(str){assert(!/undefined|NaN|Infinity/.test(str));this.text.push(str);}};
}
function option(r,id){
  const model=r.xr.foot.snapshot,t=walkTargets11(model).find(b=>b.id===id),p=walkPanel11(model);
  const x=p.x+((t.x+t.w/2)/p.pixelsX-.5)*p.width;
  const y=p.y+(.5-(t.y+t.h/2)/p.pixelsY)*p.height;
  r.right.targetRaySpace=pose(x,y,-.21);
  r.tap(r.right,0);
}

// These are deliberately separate from the flown landing. Each fabricates
// a cell fix to probe the real surface and real contact geometry in isolation.
function checkLandmarks(ctx){
  const m=ctx.core.m;
  const tower=airportSites().find(b=>b.kind==='tower');
  const under=planEarth14(ctx,cell(site(tower.s-7.1,tower.c)));
  assert.match(under.reason,/tower/i);
  const near=walker(ctx,cell(site(tower.s-11.3,tower.c),[1,0,0]));
  assert(near.step14(1,0));
  assert.equal(near.step14(3,0,true),null);
  const address=m._oc_towers_out()/8;
  const [east,north]=m.HEAPF64.slice(address,address+2);
  assert.match(planEarth14(ctx,cell(site(east,north))).reason,/tower/i);
  // Both ends of this path are clear. A 12 cm thick runway board is
  // between them, so neither continuous running nor the arc can cross.
  const b=boards(START.lat,START.lon)[0],[dx,dy]=b.face;
  const road=walker(ctx,cell(site(b.e+dx*5.1,b.n+dy*5.1),[-dx,-dy,0]));
  const end=road.site.support(road.floor.s+4,road.floor.c);
  assert(!end.reason);
  assert.equal(road.step14(4,0,true),null);
  for(let i=0;i<100;i++)road.walk14(1/60,joystick(0,{fwd:1,run:true}));
  assert(road.floor.s>4.4&&road.floor.s<4.75);

  // The platform is supported at deck level. Neither the ocean nor the
  // first unsupported step off the outer edge can be walked on.
  const gulf=(along,aside,h=1.2)=>{
    const [u,v]=TO_SHORE,site=siteAxes(START.lat,START.lon);
    const radial=scale(LEVEL.up,Math.sqrt(RE**2-along**2-aside**2));
    const level=add(radial,add(scale(LEVEL.east,u*along+v*aside),scale(LEVEL.north,v*along-u*aside)));
    return sub(toSite(scale(level,(RE+h)/RE),site),[0,0,RE]);
  };
  const water=gulf(0,0);
  assert(Number.isNaN(m._oc_surface14(...water)));
  assert.match(planEarth14(ctx,cell(water)).reason,/water/i);
  const edge=gulf(-70,0,41.2),toSea=unit(sub(gulf(-80,0,41.2),edge));
  const deck=walker(ctx,cell(edge,toSea));
  close(deck.core.o.h,40);assert(deck.step14(1,0));
  assert.equal(deck.step14(2,0,true),null);
  const sand=m._oc_surface14(...gulf(6250,20));
  const beach=walker(ctx,cell(gulf(6250,20,sand+1.2)));
  assert(beach.floor.region==='shore'&&beach.step14(2,0,true));
  close(heightOf(beach.eye),beach.core.o.h+WALK.eye);
  const range=mapFrom(START.lat,START.lon);
  const inRange=(x,y)=>cell(range.at(x,y,m._oc_surface14(...range.at(x,y,2100))+1.2));
  assert.match(planEarth14(ctx,inRange(5500,1050)).reason,/steep/i);
  const hill=walker(ctx,inRange(-12849,-4757));
  assert(hill.floor.region==='range'&&hill.floor.h>650&&hill.floor.h<660);
  close(heightOf(hill.eye),hill.floor.h+WALK.eye);
}

for(const plain of [false,true]){
  test('17C release, real contacts, controllers and return preserve both clocks · '+(plain?'JS':'Wasm'),async()=>{
    const r=await seat({plain}),{xr,ctx,core:c}=r;
    Object.assign(xr.hooks,{EarthSession14,planEarth14});
    const cues=[];
    ctx.near=new Scene();
    ctx.sound={cue:(name,data)=>cues.push({name,data})};
    ctx.airfield={paved:pavement(START.lat,START.lon)};
    globalThis.document.createElement=()=>({getContext:canvas});
    r.select('scene-runway');r.select('resume');
    c.auto(0);c.m._oc_guard(0);c.read();assert(c.equip());
    const saved=[],tape=c.recorder=new FlightTape08(ctx,x=>saved.push(x));
    ctx.blackbox={tape,add:x=>saved.push(x)};
    const e=xr.escape;
    assert(e.launch(xr,0));
    for(let i=0;i<120&&!e.terminal;i++)e.step(xr,.2,0);
    assert.equal(e.current.phase,5);assert.equal(e.current.region,0);
    const receipt=()=>JSON.stringify({hash:c.hash(),walk:c.m._oc_walk_hash(),fuel:c.s.prop,clock:c.s.t,
      history:e.history,record:tape.count,charge:c.systems.battery,systemTick:c.systems.tick,
      q:cell13(c),saves:saved.length});
    const before=receipt();
    for(let i=0;i<23;i++)r.read(100);
    assert(xr.menu);
    const result=xr.recoverySite14();
    assert(result.available,result.reason);
    assert.equal(result.plan.site.frame.radius,RE);
    r.select('step-out');
    const walk=xr.foot;
    assert(walk instanceof EarthSession14);
    const v=walk.v,o=v.core.o;
    let now=3000;
    function frame(dt=.02){
      now+=dt*1000;r.read(dt*1000);
      xr.foot?.advance14(dt,now);
    }
    frame();
    assert(walk.snapshot.earth&&walk.snapshot.rescue&&!walk.snapshot.watch);
    const q=e.current,p=walk.pose14();
    close(heightOf(p.eye),WALK.eye);
    const base=add(q.eye,scale(unit(add(q.eye,[0,0,RE])),-1.2));
    same(walk.cell14.group.position.toArray(),three(sub(base,p.eye)));
    close(Math.hypot(...sub(p.eye,q.eye)),Math.hypot(2.6,.5),2e-6);
    assert(o.pressure>101200&&o.pressure<101325);
    const start=o.s;
    // Head lean moves both eyes together and cannot alter movement or IPD.
    xr.pose=pose(.5,-.9,.5);
    const l=walk.local14(pose(.468,-.9,.5)),h=walk.local14(pose(.532,-.9,.5));
    close(h.pos[0]-l.pos[0],.064);close(h.pos[1],-.65);
    close(Math.hypot((l.pos[0]+h.pos[0])/2,h.pos[2]),.22);
    xr.pose=pose();
    r.left.gamepad.axes[3]=1;
    for(let i=0;i<55;i++)frame();
    r.left.gamepad.axes[3]=0;
    for(let i=0;i<20;i++)frame();
    assert(o.s>start+1);
    const steps=cues.filter(c=>c.name==='step');
    assert(steps.length>=2&&steps.every(c=>c.data.surface==='tarmac'));
    assert.equal(steps[0].data.side,-steps[1].data.side);
    const stopped=o.s;
    r.tap(r.left,4);r.tap(r.right,4);frame();
    assert.equal(walk.mode,'walk');close(o.s,stopped);
    // Aim to the left, release only after the shared controller dwell.
    r.left.targetRaySpace=pose(0,-.15,-.2,[0,Math.SQRT1_2,0,Math.SQRT1_2]);
    press(r.left,0);
    for(let i=0;i<13;i++)frame();
    assert(walk.snapshot.hop?.ready,JSON.stringify(walk.snapshot.hop));
    const mark=walk.snapshot.hop,old=o.c;
    assert.equal(walk.marker.group.parent,ctx.near);
    assert(walk.marker.group.visible);
    const motion=walk.pose14();
    const dial=walk.marker.goal.getWorldPosition(new Vector3()).toArray();
    const ray=add(scale(motion.right,mark.to[0]),scale(motion.fwd,-mark.to[2]));
    same(dial,three(add(ray,scale(motion.up,mark.to[1]+.044+.16))));
    press(r.left);frame();frame();
    close(o.c-old,mark.dc);
    assert(!walk.marker.group.visible);
    assert.equal(cues.filter(c=>c.name==='step').length,steps.length);
    const after=o.c;
    press(r.left,0);
    for(let i=0;i<13;i++)frame();
    assert(walk.snapshot.hop?.ready);
    r.right.gripSpace.lost=true;frame();
    assert(xr.menu&&!walk.snapshot.hop);
    r.right.gripSpace.lost=false;press(r.left);frame();
    close(o.c,after);
    const paused=o.t;
    for(let i=0;i<6;i++)frame();
    close(o.t,paused);
    assert.equal(receipt(),before);
    option(r,'finish');
    assert(!xr.foot&&xr.menu&&e.active&&e.terminal);
    assert.equal(ctx.near.children.length,0);
    close(e.walkTime14,paused);
    assert.equal(receipt(),before);
    // A second visit is still tied to the landed cell.
    r.select('step-out');frame();
    close(xr.foot.v.core.o.s,start);
    xr.finishRecovery14(now);
    assert.equal(receipt(),before);
    checkLandmarks(ctx);
    assert.equal(receipt(),before);
    console.log('E-01',plain?'JS':'Wasm',q.age,q.impact,q.eye,'walked',o.walked,'m, arc',mark.range,'m');
  });
}
