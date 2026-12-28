// Controller samples and the native 50 Hz walker. No renderer, synthetic
// relocation, dry-run position edits or keyboard. MIT.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {Core,DT} from '../src/core.js';
import {WalkCore,PLACE,USE,WHERE,WALK} from '../src/walk-core.js';
import {viewAxes,wrapPi} from '../src/walk-math.js';
import {LandTeller,withDeck} from '../src/walk-land.js';
import {OpenSolids} from '../src/ground-solid.js';
import {SCENE} from '../src/scenes-cards.js';
import {visit,withVisit,ladder} from '../src/visit-walk.js';
import {LIFT,OVERLOOK,VIEW,HALL,CAR,FOUND,STRUCTURE,setLift,world} from '../src/visit-plan.js';
import {seatOrigin} from '../src/xr-seat.js';
import {XRStride11,headYaw11,walkGuide11} from '../src/xr-stride11.js';

const rad=Math.PI/180;
const near=(v,w,tol=1e-8)=>assert(Math.abs(v-w)<tol,v+' vs '+w);
const tracked=(heading,pitch=0,x=.25)=>{
  const s=Math.sin(-heading/2),c=Math.cos(-heading/2);
  const t=Math.sin(pitch/2),d=Math.cos(pitch/2);
  return {position:{x,y:1.4,z:-.1},orientation:{x:c*t,y:s*d,z:-s*t,w:c*d}};
};
const pad=()=>({axes:[0,0],squeeze:false});
function rig(yaw=0,origin=-.58){
  return {left:pad(),right:pad(),origin:seatOrigin(tracked(origin)),pose:{transform:tracked(origin+yaw)}};
}
const body=()=>({look:{heading:.3,pitch:.72}});
const speed=c=>Math.hypot(c.fwd,c.right);

test('local forward and strafe follow tracked yaw without accumulating head rotation',()=>{
  const stride=new XRStride11(),v=body(),xr=rig();
  for(const angle of [-160,-90,-42,0,69,90,160]){
    for(const pitch of [0,.71,-.8,Math.PI/2]){
      xr.pose.transform=tracked(-.58+angle*rad,pitch,.5);
      near(headYaw11(xr),angle*rad);
      xr.left.axes=[0,-1];
      const c=stride.controls(xr,v,DT,{});
      near(c.fwd,Math.cos(angle*rad));near(c.right,Math.sin(angle*rad));
      xr.left.axes=[1,0];
      const d=stride.controls(xr,v,DT,{});
      near(d.fwd,-Math.sin(angle*rad));near(d.right,Math.cos(angle*rad));
      near(v.look.heading,.3);assert.equal(v.look.pitch,0);
      const expected=viewAxes(.7,.3+angle*rad,0).fwd,base=viewAxes(.7,c.heading,0);
      expected.forEach((x,i)=>near(base.fwd[i]*c.fwd+base.right[i]*c.right,x));
    }
  }
  xr.origin=seatOrigin(xr.pose.transform=tracked(1.4));near(headYaw11(xr),0);
});

test('analog movement rejects resting drift, clamps diagonals and emits only requested hand actions',()=>{
  const stride=new XRStride11(),v=body(),xr=rig(.9);
  xr.left.axes=[.1,-.09];
  const rest=stride.controls(xr,v,DT);
  assert.equal(speed(rest),0);
  xr.left.axes=[.32,-.23];xr.left.squeeze=true;
  const c=stride.controls(xr,v,DT,{use:true,jump:true});
  assert(speed(c)>.1 && speed(c)<.5 && c.run && c.use && c.jump && !c.drop && !c.toss);
  xr.left.axes=[1,1];
  const next=stride.controls(xr,v,DT);
  near(speed(next),1);assert(!next.use&&!next.jump);
  for(const broken of [{left:null},{right:null},{pose:null},{left:{axes:[NaN,1]}},{origin:null}]){
    const inert=stride.controls({...xr,...broken},v,DT,{use:true,jump:true});
    assert(!speed(inert) && !inert.run && !inert.use && !inert.jump);
    assert(Number.isFinite(inert.heading));
  }
  assert.equal(speed(stride.controls(xr,v,0)),0);
});

test('one snap per deliberate push, yaw wrapping and time-based smooth turn at 72, 90 and 120 Hz',()=>{
  const stride=new XRStride11(),v=body(),xr=rig(.3);
  v.look.heading=170*rad;
  xr.right.axes=[.9,0];
  for(let i=0;i<90;i++)near(stride.controls(xr,v,1/90).heading,-160*rad);
  xr.right.axes=[-.45,0];stride.controls(xr,v,DT);
  xr.right.axes=[-1,0];near(stride.controls(xr,v,DT).heading,-160*rad);
  xr.right.axes=[0,1];stride.controls(xr,v,DT);
  xr.right.axes=[-1,0];near(stride.controls(xr,v,DT).heading,170*rad);
  for(const hz of [72,90,120]){
    stride.reset();v.look.heading=.3;
    xr.right.axes=[-1,0];
    for(let i=0;i<hz;i++)stride.controls(xr,v,1/hz,{turn:'smooth'});
    near(v.look.heading,.3-75*rad);
    xr.right.axes=[1,0];
    for(let i=0;i<hz;i++)stride.controls(xr,v,1/hz,{turn:'smooth'});
    near(v.look.heading,.3);
  }
});

const root=fileURLToPath(new URL('../../',import.meta.url));
const built=process.env.ORBIT_CORE?resolve(process.env.ORBIT_CORE):resolve(root,'build-web-core/orbit_core.js');
const factory=existsSync(built)?built:resolve(root,'web/generated/orbit_core.js');

async function begin(t,scene=SCENE.deck,yaw=0,empty=false) {
  const c=new Core(await createRequire(import.meta.url)(factory)());
  c.reset();c.m._oc_world(1);
  assert.equal(c.m._oc_scene(scene),1);
  c.m._oc_guard(1);c.m._oc_ring_wind(17,1);c.read();
  if(scene===SCENE.approach)c.step(3600);
  assert(!c.s.crashed && !c.s.throttle);
  const w=new WalkCore(c.m);
  assert.equal(w.refusal(PLACE.craft),0);
  w.reset(PLACE.craft);
  visit.reset();t.after(()=>visit.reset());
  if(empty)setLift(VIEW.floor,0,1); // initial condition only, before loading any native tiles
  const o=w.o;
  const land=new LandTeller(w,withVisit(withDeck(new OpenSolids())));
  land.round(o.s,o.c,Infinity);w.step(0);
  const v={core:w,look:{heading:o.heading,pitch:0},land};
  const stride=new XRStride11(),xr=rig(yaw);
  const start=c.s.t,fuel=c.s.prop;
  const here=()=>[o.s,o.c,o.h].map(n=>n.toFixed(2)).join('/');
  const guide=()=>walkGuide11(v,headYaw11(xr));
  const log=new Set(),dist=p=>Math.hypot(p.s-o.s,p.c-o.c);
  const tick=({side=0,forward=0,run=false,turn=0,use=false,jump=false}={},n=4)=>{
    xr.left.axes=[side,-forward];xr.left.squeeze=run;xr.right.axes=[turn,0];
    const cmd=stride.controls(xr,v,n*DT,{use,jump});
    land.round(o.s,o.c);
    visit.controls(w,land,cmd);w.controls(cmd);visit.step(w,land,n);
    c.step(n);
    near(c.s.t-start,o.t,1e-6);
    near(c.s.prop,fuel);
    assert(!c.s.crashed && !c.s.throttle);
  };
  const stop=()=>{for(let k=0;k<10;k++)tick();};
  // This pilot sees only the guide's bearing and distance. It has no
  // waypoints to follow or ability to write a position or a heading.
  function follow(done){
    for(let i=0;i<900;i++){
      const hash=w.hash(),g=guide();
      assert(g,'missing route at '+here());assert.equal(w.hash(),hash);
      assert(Number.isFinite(g.bearing)&&Math.abs(g.bearing)<=180&&Number.isFinite(g.range));
      log.add(g.label);
      if(done(g)){stop();return guide();}
      const a=g.bearing*rad,mag=Math.max(.3,Math.min(1,g.range*.95));
      tick({side:Math.sin(a)*mag,forward:Math.cos(a)*mag,run:g.range>5});
    }
    assert.fail('guide stalled at '+here()+' '+JSON.stringify(guide()));
  }
  function ride(up) {
    const g=guide(),x=o.s,z=o.c;
    assert.equal(g.action,up?'Ride up':'Ride down',here()+' '+JSON.stringify(g));
    tick({use:true},1);assert(visit.trip?.aboard);
    for(let i=0;i<170&&visit.trip;i++){
      const l=guide();
      log.add(l.label);assert(!l.action);
      tick({forward:1,side:-1,run:true,jump:true});
      near(o.h,FOUND.height,1e-5);near(o.s,x,.04);near(o.c,z,.04);
    }
    assert(!visit.trip);stop();near(o.h,up?VIEW.floor:HALL.floor,.001);
  }
  return {o,w,c,land,v,xr,guide,dist,tick,stop,log,here,follow,ride};
}

test('native walking, looking and turning obey the local deck signs',async t=>{
  const {o,xr,tick,stop,v}=await begin(t,SCENE.deck,.5);
  const initial={s:o.s,c:o.c,heading:o.heading};
  for(let i=0;i<16;i++)tick({forward:1});
  // The native legs relax to the new pace over 0.25 s.
  stop();stop();stop();
  near(wrapPi(Math.atan2(o.c-initial.c,o.s-initial.s)-initial.heading),.5,.002);
  near(o.heading,initial.heading);
  const p={s:o.s,c:o.c};
  xr.pose.transform=tracked(-.58-.3);
  for(let i=0;i<14;i++)tick({turn:1});stop();
  near(v.look.heading,wrapPi(initial.heading+30*rad));
  near(o.s,p.s,.001);near(o.c,p.c,.001);
  for(let i=0;i<12;i++)tick({side:1});
  stop();
  near(wrapPi(Math.atan2(o.c-p.c,o.s-p.s)-v.look.heading),Math.PI/2-.3,.002);
});

for(const scene of [SCENE.deck,SCENE.approach])test('native controller round trip from '+(scene===SCENE.deck?'the deck start':'an actual Pad 2 arrival'),async t=>{
  const r=await begin(t,scene,scene===SCENE.deck?.3:-.47);
  const {o,w,land,dist,guide,tick,stop,follow,ride,here,log}=r;
  const foot=ladder(o);
  assert.equal(o.where,WHERE.floor);
  assert.equal(guide().label,'Gateway entrance');
  assert.equal(guide().action,'Board ship');
  const up=follow(g=>g.action==='Ride up'&&g.range<.22);
  assert.equal(up.action,'Ride up');assert(dist(LIFT)<.38);
  ride(true);
  follow(g=>g.label==='Pad 2 window'&&g.range<.20);
  assert(dist(OVERLOOK)<.38 && visit.observed && o.h>=17.99);
  const window=here();
  // Back away from the window normally. A column stands between the
  // walker and the lift on this line.
  for(let n=0;n<75 && guide().label==='Pad 2 window';n++){
    const a=Math.PI/2-r.v.look.heading-headYaw11(r.xr);
    tick({side:Math.sin(a),forward:Math.cos(a)});
  }
  stop();
  assert.equal(guide().label,'Return lift');
  const pier=STRUCTURE.find(p=>p.kind==='column'&&p.s>LIFT.s&&p.c<LIFT.c);
  const g=guide(),a=r.v.look.heading+headYaw11(r.xr)+g.bearing*rad;
  for(let i=0;i<=30;i++){
    const x=o.s+g.range*i/30*Math.cos(a),y=o.c+g.range*i/30*Math.sin(a);
    assert(Math.abs(x-pier.s)>pier.l/2+WALK.radius || Math.abs(y-pier.c)>pier.w/2+WALK.radius,
      'return direction should clear the column');
  }
  follow(g=>g.action==='Ride down'&&g.range<.22);
  ride(false);
  follow(g=>g.action==='Board ship'&&g.label==='Ship ladder');
  assert.equal(o.use,USE.board,here());assert(dist(foot)<WALK.reach);
  tick({use:true},1);
  assert(o.aboard && !land.left);
  t.diagnostic(JSON.stringify({scene,window,seconds:o.t,labels:[...log],hash:w.hash()}));
});

test('a car left upstairs must be called from the ground and must arrive before boarding',async t=>{
  const r=await begin(t,SCENE.deck,.5,true);
  const {follow,guide,tick,o}=r;
  follow(g=>g.action==='Call lift' && g.range<.15);
  assert.equal(guide().action,'Call lift');
  const saved=[o.s,o.c];
  tick({use:true},1);
  assert(visit.trip && !visit.trip.aboard && !visit.trip.up);
  for(let k=0;k<170 && visit.trip;k++){
    const g=guide();
    assert.equal(g.label,'Lift arriving');assert.equal(g.action,'');
    tick();
    near(o.h,HALL.floor,.001);near(o.s,saved[0],.03);near(o.c,saved[1],.03);
  }
  assert.equal(FOUND.height,HALL.floor);
  assert(!visit.trip && !visit.seen);
  follow(g=>g.action==='Ride up'&&g.range<.18);
  r.ride(true);
  assert(visit.seen && !visit.observed);
});

test('a guide only advertises a lift action from a usable position',()=>{
  visit.reset();
  const o={open:1,where:WHERE.floor,ground:1,breath:1,use:0,vc:0,speed:0,h:HALL.floor,...LIFT};
  const v={core:{o},look:{heading:0}};
  const action=()=>walkGuide11(v)?.action;
  assert.equal(action(),'Ride up');
  o.vc=-4;o.speed=4;assert.equal(action(),'');
  o.vc=0;o.speed=0;o.ground=0;assert.equal(action(),'');
  o.ground=1;o.h=.75;assert.equal(action(),'');
  o.h=HALL.floor;Object.assign(o,world(CAR.x+CAR.half+.15,CAR.front+1));assert.equal(action(),'');
  o.aboard=1;assert.equal(walkGuide11(v),null);
});
