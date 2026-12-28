// Turnaround, terminal flight boundary and delivery serials. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Booster18,STANDS18} from '../src/booster18.js';
import {Depot17,STORE17} from '../src/surface17.js';
import {DT,RING} from '../src/core.js';

const close=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
const accept=(k,x)=>x;
function setup(kind='tanker',dwell=0){
  const d=new Booster18({repeat:true,dwell});
  assert.ok(d.request(kind));d.sample(0);return d;
}
const pilot={sectorS:0,c:0,height:3};
const weather=(s,c,h)=>({rho:1.22*(1-h/300),along:2.7,across:-3.3,up:.3});

test('Both vehicles spend their own fuel, leave after 90 s dwell and coast outside the whole rim',t=>{
  const d=new Booster18({repeat:true}),depot=new Depot17();
  for(const k of ['tanker','cargo'])d.request(k);
  const input={airAt:weather,deck:pilot,accept:depot.accept.bind(depot)};
  d.sample(0);d.sample(53,input);
  const cold={},first={},burn={},marks={};
  for(let i=2651;i<=9000;i++){
    const seconds=i*DT;
    for(const q of d.sample(seconds,input)){
      const b=STANDS18[q.kind],out=q.departure;
      close(q.burned+q.prop,b.prop);
      close(q.mass,q.dry+q.prop+q.payload);
      if(!out)continue;
      assert.equal(q.mode,'auto');
      assert.equal(q.payload,0);
      if(!burn[q.kind])burn[q.kind]=q.prop;
      if(i<out.earliestTick){
        assert.ok(q.supported&&q.locked&&q.thrust===0&&q.visible);
        assert.equal(q.phase,'delivered');close(q.prop,burn[q.kind]);
      }
      if(q.phase==='climb'){
        assert.ok(q.visible&&!q.supported&&!q.contact&&q.link===0);
        assert.ok(out.liftTime>=out.completeTick*DT+93);
        if(!first[q.kind])first[q.kind]=q;
        if(q.h>110)assert.equal(q.gear,0);
      }
      if(q.phase==='coast'){
        assert.equal(q.thrust,0);assert.equal(q.airDensity,0);
        close(q.prop,out.cutProp);assert.ok(q.visible);
        cold[q.kind]??={t:seconds,h:q.h,c:q.c,vh:q.vh,u:q.vsAlong,v:q.vsAcross};
        assert.ok(q.h-16>=424);
      }
      if(q.visible&&q.h>440){
        let seen=0;
        d.tracks(q.s,q.c,q.h,1,()=>seen++);
        assert.ok(seen>=18);
      }
      if(q.phase==='handover'&&!marks[q.kind]){
        marks[q.kind]=q.handover;
        assert.equal(q,first[q.kind]);
        assert.ok(q.ignition===0&&!q.thrust&&!q.damage&&q.starts===2&&!q.visible);
        assert.ok(q.c< -RING.width/2-21.99&&q.h>440);
        assert.ok(out.cold.margin>8&&q.handover.clearance>8);
        const a=cold[q.kind],dt=seconds-a.t,r=RING.floor-a.h;
        // Independent inertial chord to the observed exit in a vacuum.
        close(q.c,a.c+dt*a.v,.0001);
        close(q.h,RING.floor-Math.hypot(r-a.vh*dt,(RING.spin*r+a.u)*dt),.001);
        close(burn[q.kind]-q.prop,q.handover.ascentFuel);
        assert.ok(q.handover.ascentFuel>650&&q.prop>750);
        t.diagnostic(JSON.stringify(q.handover));
      }
    }
  }
  assert.equal(d.handoffs.length,2);
  assert.deepEqual(new Set(Object.keys(marks)),new Set(['cargo','tanker']));
  assert.equal(depot.receipt.length,4);
  assert.equal(d.actors.every(q=>q.phase==='handover'),true);
  d.sample(200000,input);
  assert.equal(d.handoffs.length,2);
  assert.deepEqual(d.serials,{tanker:1,cargo:1});
});

test('Even a batched clock may dispatch only whole loads. Serials, finite wash material and depot receipts survive repeats',()=>{
  const d=setup();d.request('cargo');
  const depot=new Depot17(16000);
  const freeKg=Object.freeze({tanker:32000,cargo:30000});
  const input={airAt:weather,accept:depot.accept.bind(depot),freeKg};
  d.sample(645,input);
  assert.deepEqual(d.serials,{tanker:2,cargo:5});
  assert.equal(d.handoffs.length,7);
  assert.equal(new Set(d.handoffs.map(q=>q.manifest)).size,7);
  assert.equal(depot.reservations.size,7);
  close(depot.stock,STORE17);close(depot.cargo,30000);
  for(const q of d.actors){
    assert.equal(q.phase,'handover');
    assert.ok(!q.visible);
    close(q.surface.dustLifted+q.surface.dust,13);
    close(q.surface.waterLifted+q.surface.water,38);
  }
  for(const k of ['tanker','cargo']){
    const previous=d.handoffs.filter(h=>h.kind===k);
    for(let i=1;i<previous.length;i++){
      assert.ok(previous[i].time-previous[i-1].time>80);
      assert.equal(previous[i].serial,previous[i-1].serial+1);
    }
  }
  const last=d.actors[0].manifest,seed={...d.serials};
  d.reset();d.request('tanker');assert.ok(d.actors[0].manifest>last);
  const resumed=new Booster18({repeat:true,serials:seed});
  resumed.request('tanker');assert.equal(resumed.actors[0].manifest,d.actors[0].manifest);
  assert.equal(seed.tanker,2);
});

test('A full depot, invalid capacity or unknown corridor cannot authorize an incoming replacement',()=>{
  const d=setup();d.sample(100,{accept});
  const first=d.actors[0];assert.equal(first.phase,'handover');
  let t=100;
  for(const tanker of [null,0,Infinity,NaN,15999.9]){
    d.sample(t+=.2,{accept,freeKg:{tanker}});
    assert.equal(d.actors[0],first);
  }
  const room={tanker:16000};
  d.sample(t+=.2,{accept,freeKg:room,link:false});
  assert.equal(d.actors[0],first);
  d.sample(t+=.2,{accept,freeKg:room});
  assert.notEqual(d.actors[0],first);
  assert.equal(d.actors[0].phase,'inbound');
  assert.ok(d.actors[0].manifest!==first.manifest);
  assert.equal(d.actors[0].serial,2);
});

test('The departure clearance covers the overhead crossing, moving traffic and the walk before ignition',()=>{
  const d=setup(),q=d.sample(54,{accept})[0];
  const scenarios=[
    {ships:[{sectorS:50,c:-430,h:470}]},
    {ships:[{sectorS:260,c:-170,h:187,vsAlong:-14}]},
    {walker:{sectorS:50,c:-150,height:2}},
    {deck:{sectorS:50,c:-170,height:194}},
    {link:false}
  ];
  for(const [i,block] of scenarios.entries()){
    d.sample(60+5*i,{...block,accept});
    assert.equal(q.phase,'departure held');assert.ok(q.reason);
    assert.equal(q.thrust,0);assert.equal(q.starts,1);
    close(q.prop,q.departure.initialProp);
    assert.ok(q.supported&&q.visible);
  }
  d.sample(120,{accept});
  assert.equal(q.phase,'handover');assert.equal(q.starts,2);
});

test('No launch with dry tanks or no recovery cartridge, and no controls can spend an accepted load twice',()=>{
  for(const limited of ['prop','starts']){
    const d=setup('tanker',2);
    const [q]=d.sample(55,{accept});
    if(limited==='prop'){q.prop=10;q.mass=q.dry+10;}else q.starts=2;
    const before=q.prop;
    d.sample(100,{accept:()=>assert.fail('second receipt')});
    assert.equal(q.phase,'departure held');assert.ok(q.visible&&q.supported);
    assert.equal(q.prop,before);assert.equal(q.thrust,0);
  }
  const d=setup(),actor=d.sample(35,{accept})[0];
  const controls={mode:'manual',cut:true,throttle:0,abort:true};
  d.sample(59,{accept,controls});
  assert.equal(actor.departure.arrivalMode,'manual');
  assert.equal(actor.mode,'auto');assert.equal(actor.phase,'climb');
  d.sample(102,{accept,controls});
  assert.equal(actor.phase,'handover');
});

test('A lost clearance during powered ascent consumes an actual abort and retains the landed vehicle',()=>{
  const d=setup(),q=d.sample(68,{accept})[0];
  assert.equal(q.phase,'climb');assert.ok(q.vh>21&&q.h>140);
  const before=q.prop;
  d.sample(125,{link:false,accept:()=>assert.fail('No second unloading')});
  assert.equal(q.phase,'missed');assert.ok(q.supported&&q.visible&&q.departure.rejected);
  assert.equal(q.starts,3);assert.ok(q.prop<before);
  close(q.c,-229,.2);assert.equal(d.handoffs.length,0);
});

test('Previewing a departure, handover and new arrival cannot spend or mutate a live serial',()=>{
  const d=setup();d.sample(65,{accept});
  const state=structuredClone([d.actors,d.serials,d.handoffs,d.events]);
  const [pre]=d.preview(25,{freeKg:{tanker:16000},accept:()=>assert.fail('write during preview')});
  assert.equal(pre.serial,2);assert.equal(pre.phase,'inbound');
  assert.deepEqual([d.actors,d.serials,d.handoffs,d.events],state);
  const [live]=d.sample(90,{freeKg:{tanker:16000}});
  assert.deepEqual(live,pre);
});
