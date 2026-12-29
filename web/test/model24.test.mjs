// Run with node --test --test-concurrency=1 web/test/model24.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  createModel24 as make, stepModel24 as step, commandModel24 as command,
  restoreModel24 as restore, model24Wind, model24Specs as plane
} from '../src/model24.js';
import {
  court24Anchors as at, court24Ground as ground, court24Sweep,
  court24Surface as surface,home24,offset24
} from '../src/court24-plan.js';
import {sweepHouse24} from '../src/house24-air.js';

// Independent low-altitude test fixture from Core's oc_ring_air profile.
// The page supplies its actual density callback. No Wasm instance needed here.
const rho=h=>{
  const z=Math.max(h,0);
  return z>=300 || h< -40 ? 0 : 1.225*Math.exp(-z/75)*(1-(z/300)**4)**2;
};
function sweep(ax,ay,az,bx,by,bz,r) {
  const road=court24Sweep(ax,ay,az,bx,by,bz,r);
  const c=Math.cos(home24.yaw),s=Math.sin(home24.yaw);
  const local=(x,y,z)=>[(x-home24.x)*c-(z-home24.z)*s,y,(x-home24.x)*s+(z-home24.z)*c];
  const building=sweepHouse24(...local(ax,ay,az),...local(bx,by,bz),r);
  return building && (!road || building.t<road.t)?building:road;
}
const court={ground,surface,sweep,lawn:at.lawn,rho};
const wait=(s,t,input={},world=court)=>step(s,t,input,world);
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
const distance=s=>Math.hypot(s.x-plane.cx,s.z-plane.cz);
const clone=o=>restore(JSON.stringify(o));
function settled(s) {
  assert.equal(s.mode,'ground',JSON.stringify(s));
  assert.equal(s.hit,'');
  assert.equal(s.surface,'strip');
  assert.equal(s.vx,0);
  assert.equal(s.groundSpeed,0);
  assert.equal(s.rpm,0);
  assert.equal(s.landings,1);
  assert.equal(s.launches,1);
  assert.equal(s.touch.surface,'strip');
  assert.ok(s.touch.time<s.event.time);
  assert.equal(s.event.kind,'stop');
  assert.ok(ground(s.x,s.z)===.018);
  assert.ok(Math.abs(s.z-17)<1.5);
  assert.ok(s.charge<1 && s.charge>0);
  assert.ok(clone(s));
}

test('Practice stages a real takeoff, the Court 01 pass, then a full assisted landing',t=>{
  const s=make('bench',court);
  assert.equal(s.mode,'bench');
  assert.equal(command(s,'demo',court),true);
  assert.equal(s.mode,'ground');
  assert.equal(s.speed,0);
  assert.equal(s.rpm,0);
  assert.equal(s.x,at.threshold[0]);
  const events=[],phases=new Set();
  let pass,last=0;
  for(let i=0;i<2200;i++) {
    if(i===900) assert.ok(command(s,'land',court));
    const a=[s.x,s.y,s.z],charge=s.charge;
    wait(s,.02);
    phases.add(s.phase);
    assert.ok(s.charge<=charge);
    assert.ok(Math.hypot(a[0]-s.x,a[1]-s.y,a[2]-s.z)<.18,'position jump at '+s.time);
    if(s.event.id>last) {
      last=s.event.id;
      events.push(s.event.kind);
    }
    if(i===889) {
      // Compare to the original 9.6 s Court still, without following its path.
      pass=[s.x,s.y,s.z,s.roll];
      near(s.x,.57,.85);
      near(s.y,9.19,.55);
      near(s.z,-17.35,.40);
      assert.ok(s.roll>.47 && s.roll<.84 && s.vx>6.5);
    }
    if(i>=600 && i<900) {
      near(distance(s),6.95,.49);
      assert.ok(s.y>7.95 && s.y<10.55);
      assert.equal(s.stalled,false);
      assert.equal(s.auto,true);
      assert.equal(s.launching,false);
    }
  }
  assert.deepEqual(events,['takeoff','touchdown','stop']);
  assert.deepEqual([...phases],['climb','pattern','join','final','rollout','manual']);
  settled(s);
  assert.ok(s.touch.sink>0 && s.touch.sink<.75 && s.touch.x< -20);
  t.diagnostic(JSON.stringify({pass,touch:s.touch,stop:s.event,charge:s.charge}));
});

test('Wind phase, accepted step, launch mode and early landing commands vary independently',()=>{
  for(const [hz,clock,ask,start] of [
    [90,8.25,2,'demo'],[72,111.375,2.5,'launch'],[60,117,11,'demo'],
    [30,88,15,'demo'],[24,428.333,21,'demo'],[50,605.999,12.5,'demo']
  ]) {
    const s=make(start,court);
    s.time=clock;
    for(let i=0;i<50*hz;i++) {
      if(i===ask*hz) assert.ok(command(s,'land',court));
      wait(s,1/hz);
      if(s.event.kind==='stop') break;
    }
    settled(s);
    assert.ok(s.touch.sink<.95);
    assert.ok(Math.abs(s.touch.z-17)<.08);
  }
});

test('Manual runway challenge, cut after launch and land on the same strip',t=>{
  const s=make('launch',court);
  wait(s,2.4);
  assert.equal(s.auto,false);
  assert.equal(s.mode,'air');
  assert.ok(s.agl>1);
  assert.ok(command(s,'cut'));
  wait(s,8);
  settled(s);
  t.diagnostic(JSON.stringify({touch:s.touch,stop:s.event}));
});

test('The transmitter can also move the model from a cold stop, then stall and recover',()=>{
  const s=make('strip',court);
  wait(s,1,{power:1});
  assert.ok(s.x> -40 && s.rpm>1000);
  assert.ok(s.throttle>.6 && s.throttle<.64);
  wait(s,1.65);
  assert.equal(s.mode,'air');
  assert.ok(s.agl>.1);
  const a=make('launch',court);
  wait(a,4);
  assert.equal(a.stalled,false);
  wait(a,1.1,{pitch:1});
  assert.ok(a.stalled && a.alpha>.218 && a.speed<5 && a.drag>a.thrust);
  wait(a,2.1);
  assert.equal(a.mode,'air');
  assert.equal(a.stalled,false);
  assert.ok(a.speed>6.5 && a.agl>1);
});

test('Turning is from bank, stick cancels the instructor and the return stays under pilot authority',()=>{
  const s=make('demo',court);
  wait(s,17.8);
  const a=clone(s),b=clone(s);
  assert.ok(command(a,'manual'));
  wait(a,.8,{bank:-.75});
  wait(b,.8,{bank:.75});
  assert.ok(!a.auto && !b.auto && a.roll<-.45 && b.roll>.45);
  assert.ok(a.vz<b.vz-4,'positive bank must bend eastbound flight toward +Z');
  assert.ok(command(a,'auto'));
  assert.ok(a.auto);
  wait(a,.03,{power:-.42});
  assert.equal(a.auto,false);
  assert.equal(s.phase,'pattern');
  assert.equal(s.auto,true);
});

test('Wind is relative, and spinward and antispinward free falls differ by four omega times speed',()=>{
  assert.ok(model24Wind(1).windX>0);
  const create=(vz)=>{
    const s=make('strip');
    Object.assign(s,{mode:'air',x:0,y:8,z:0,agl:7.74,vz,yaw:vz>0?Math.PI:0});
    return s;
  };
  const still=()=>({windX:0,windZ:0}),empty={wind:still,rho:()=>0};
  const a=create(-7),b=create(7);
  const dt=.01;
  wait(a,dt,{},empty);
  wait(b,dt,{},empty);
  near((b.vy-a.vy)/dt,4*plane.omega*7);
  near((a.vy+b.vy)/(2*dt),-(plane.omega**2)*(5000-8));
  assert.equal(a.lift,0);
  assert.equal(a.drag,0);
  const head=create(-7),tail=create(-7);
  wait(head,dt,{}, {wind:()=>({windX:0,windZ:1}),rho});
  wait(tail,dt,{}, {wind:()=>({windX:0,windZ:-1}),rho});
  assert.ok(head.speed>tail.speed+1.95 && head.lift>tail.lift);
  const curved=create(-7);
  curved.z=-37;
  let point;
  wait(curved,dt,{}, {rho:(height,x)=>{point=[height,x];return rho(height)}});
  near(point[0],5000-Math.hypot(5000-8,37));
  near(point[1],0);
});

test('Exact depletion limits work, bench alone recharges, paused and invalid deltas are inert',()=>{
  const s=make('launch');
  const copy=structuredClone(s);
  for(const dt of [0,-1,NaN,Infinity]) step(s,dt,{power:1},court);
  assert.deepEqual(s,copy);
  wait(s,2.4);
  const current=clone(s);
  s.charge=.003/plane.batteryJ;
  wait(s,.01);
  wait(current,.01);
  near(s.watts,.3);
  assert.ok(s.thrust<current.thrust*.03);
  assert.equal(s.event.kind,'empty');
  assert.equal(s.charge,0);
  wait(s,.1,{power:1});
  assert.equal(s.thrust,0);
  assert.equal(s.throttle,0);
  assert.equal(command(s,'demo',court),false);
  assert.ok(command(s,'reset',court));
  wait(s,4);
  assert.equal(s.charge,0);
  assert.ok(command(s,'retrieve',court));
  wait(s,15);
  near(s.charge,.25);
  assert.equal(s.mode,'bench');
  const before=s.charge;
  assert.ok(command(s,'launch',court));
  assert.equal(s.charge,before);
  assert.ok(command(s,'retrieve',court));
  wait(s,60);
  assert.equal(s.charge,1);
});

test('Obstacle sweep catches an outboard strike where the fuselage passes clear',()=>{
  // A vertical post, narrower than one 100 Hz interval at cruise.
  const s=make('launch',court);
  wait(s,3.5);
  const x=s.x+.307,z=s.z+.747;
  const pole=(ax,ay,az,bx,by,bz,r)=>{
    if(Math.min(az,bz)-r>z || Math.max(az,bz)+r<z ||
       ax-r>x || bx+r<x || bx<=ax) return null;
    return {kind:'pole',t:Math.max(0,(x-r-ax)/(bx-ax))};
  };
  assert.equal(pole(s.x,s.y,s.z,x+.1,s.y,s.z,.2),null);
  wait(s,.15,{}, {...court,sweep:pole});
  assert.equal(s.hit,'pole');
  assert.ok(s.x<x);
  assert.equal(s.event.kind,'hit');
  assert.ok(s.event.time>3.5 && s.event.time<3.56);
  const stopped=[s.x,s.y,s.z,s.charge];
  wait(s,1,{power:1,bank:1});
  assert.deepEqual([s.x,s.y,s.z,s.charge],stopped);
  assert.equal(s.hits,1);
  assert.equal(s.landings,0);
  assert.ok(command(s,'retrieve',court));
  assert.equal(s.mode,'bench');
  assert.equal(s.charge,stopped[3]);
});

test('Reserve warning brings the instructor home and leaves the hand pilot in control',()=>{
  const s=make('demo',court);
  wait(s,16);
  s.charge=plane.reserve+.0001;
  const hand=clone(s);
  assert.ok(command(hand,'manual'));
  wait(s,.5);
  wait(hand,.5);
  for(const q of [s,hand]) {
    assert.equal(q.low,true);
    assert.equal(q.event.kind,'low');
    assert.ok(clone(q));
  }
  assert.equal(s.phase,'join');
  assert.equal(hand.phase,'manual');
  assert.equal(hand.auto,false);
  wait(s,30);
  settled(s);
  assert.ok(s.low && s.charge>0);
  command(s,'retrieve',court);
  wait(s,5);
  assert.equal(s.low,false);
});

test('A failed flare, a wingtip scrape, landing off the pavement and contact with a house stay distinct',()=>{
  const s=make('launch',court);
  wait(s,2.4);
  assert.ok(command(s,'cut'));
  const hard=clone(s),grass=clone(s),wing=clone(s),house=clone(s);
  wait(hard,1.5,{pitch:-1});
  assert.equal(hard.mode,'hit');
  assert.ok(['hard','propeller'].includes(hard.hit));
  wait(grass,2,{}, {...court,surface:()=> 'grass'});
  assert.equal(grass.hit,'grass');
  Object.assign(wing,{roll:.91,y:.49,agl:.2,vy:-1});
  wait(wing,.01,{bank:1});
  assert.equal(wing.hit,'wing');
  Object.assign(house,{x:-28,z:13,y:3.25,agl:2.99,yaw:0,vx:0,vz:-7});
  wait(house,.6);
  assert.equal(house.hit,'neighbour');
  for(const q of [hard,grass,wing,house]) {
    assert.equal(q.mode,'hit');
    assert.equal(q.landings,0);
    assert.ok(clone(q));
  }
});

test('The geofence steers back once and a pilot override can still lose the model',()=>{
  const s=make('launch',court);
  wait(s,11.66);
  assert.ok(s.edge && s.auto && s.x>42);
  const outside=clone(s);
  wait(s,11);
  assert.ok(!s.edge && s.auto && s.phase==='pattern');
  assert.ok(distance(s)<8);
  wait(outside,2,{power:.2});
  assert.equal(outside.mode,'hit');
  assert.equal(outside.hit,'range');
  assert.equal(outside.event.kind,'range');
  assert.equal(outside.auto,false);
  assert.equal(outside.landings,0);
});

test('The rotated front porch stops an actual flight, the same path above the roof stays open',()=>{
  const [x,z]=offset24(home24,.82,5.6);
  const yaw=-home24.yaw;
  const east=7*Math.sin(yaw),north=-7*Math.cos(yaw);
  for(const y of [3.1,11.5]) {
    const s=make('strip',court);
    Object.assign(s,{x,z,y,agl:y-plane.gear,yaw,mode:'air',vx:east,vz:north,throttle:.32});
    wait(s,.85);
    if(y<4) {
      assert.equal(s.hit,'house');
      assert.ok(s.event.time>.28 && s.event.time<.48);
    } else {
      assert.equal(s.hit,'');
      assert.equal(s.mode,'air');
    }
  }
});

test('A JSON round trip preserves the approach, trial branches are independent and invalid states fail closed',()=>{
  const s=make('demo',court);
  wait(s,18);
  assert.ok(command(s,'land'));
  wait(s,16);
  assert.equal(s.phase,'final');
  const saved=JSON.stringify(s),resumed=restore(saved);
  assert.ok(resumed);
  wait(s,10);
  wait(resumed,10);
  settled(resumed);
  assert.deepEqual(resumed,s);
  const other=restore(resumed);
  other.event.kind='changed';
  other.touch.z=2;
  assert.equal(resumed.event.kind,'stop');
  assert.ok(resumed.touch.z>16);
  for(const patch of [{version:23},{charge:1.01},{throttle:-.2},{pitch:NaN},{time:Infinity},
     {x:1000},{phase:'bench'},{mode:'unknown'},{auto:true},{touch:{}},{event:null},{add:1}]) {
    assert.equal(restore({...s,...patch}),null);
  }
  for(const q of ['',null,{},[],42,'{','x'.repeat(5000)]) assert.equal(restore(q),null);
  assert.equal(make('lawn',court).x,at.lawn[0]);
});

// Run against the same providers as the page whenever an existing built
// core is available, without rebuilding one or loading a player's state.
import {sites24} from '../src/site24-plan.js';
const built=process.env.ORBIT_CORE ? resolve(process.env.ORBIT_CORE) :
  fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url));
for(const path of [built,join(dirname(built),'orbit_core_plain.js')]) {
  test('Practice completes using oc_ring_air from '+path.split(/[\\/]/).at(-1),
    {skip:!existsSync(path) && 'No local core provider'},async t=>{
      const m=await createRequire(import.meta.url)(path)();
      const loc=m._malloc(40);
      let count=0,err=0;
      const provider={...court,rho(h,x) {
        m._oc_ring_air(h,x+sites24.homestead.c,loc);
        const r=m.HEAPF64[loc/8];
        err=Math.max(err,Math.abs(r-rho(h)));
        count++;
        return r;
      }};
      const s=make('demo',provider);
      wait(s,18,{},provider);
      assert.ok(command(s,'land',provider));
      wait(s,27,{},provider);
      settled(s);
      assert.ok(count>=4000);
      assert.ok(err<1e-10);
      t.diagnostic(JSON.stringify({count,err,touch:s.touch,stop:s.event}));
    });
}
