// Gateway freight. These are operating claims, including independent checks
// on the rotating frame, physical contacts, observer and delivery ledger. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Booster18,STANDS18} from '../src/booster18.js';
import {basis18,point18,FOOT18,shoe18} from '../src/booster-flight18.js';
import {standing,inRing,onDeck,flush,HALF_C,HALF_S,PADS} from '../src/ring-deck-plan.js';
import {dayCrew,padCrew} from '../src/ring-deck-crew.js';
import {OVERLOOK,VIEW,PAD,STRUCTURE} from '../src/visit-plan.js';
import {RING,DT} from '../src/core.js';
import {Depot17,START17} from '../src/surface17.js';
const close=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<=e,x+' vs '+y+' +/- '+e);
const tanker=STANDS18.tanker;
const origin={sectorS:0,c:0,height:3};
const free={deck:origin,ringRange:5000,walker:{s:OVERLOOK.s,c:OVERLOOK.c,h:VIEW.floor}};
const receive=(k,x)=>x;
const both=()=>{
  const d=new Booster18();
  assert.ok(d.request('cargo'));assert.ok(d.request('tanker'));
  d.sample(0);return d;
};
function observerAt(i,x=0){
  const body={sectorS:tanker.sectorS+x,c:tanker.c,height:2};
  return {...free,[i]:body};
}

test('Free drift agrees with inertial straight flight past a turning floor, including arc scale',()=>{
  const d=both(),{floor:R,spin:W}=RING;
  const initial=structuredClone(d.actors);
  d.sample(4,{controls:{cut:true}});
  for(const q of d.actors){
    const t=4,p=initial.find(x=>x.id===q.id),r=R-p.h,v=W*r+p.vsAlong;
    close(q.h,R-Math.hypot(r-p.vh*t,v*t),.0002);
    close(q.s,p.s+R*(Math.atan2(v*t,r-p.vh*t)-W*t),.0003);
    close(q.c,p.c+t*p.vsAcross);
    assert.ok(q.s<p.s-25);
    assert.equal(q.prop,p.prop);assert.equal(q.thrust,0);
  }
});

test('Only accepted 20 ms intervals spend fuel, views and forecast copies cannot credit the depot',()=>{
  const d=new Booster18();d.request('tanker');
  let calls=0;
  const input={...free,accept:(k,x)=>{calls++;return x;}};
  d.sample(1694.5,input);
  const held=structuredClone(d.actors);
  d.sample(1694.5,input);d.sample(107,input);d.sample(NaN,input);
  assert.deepEqual(d.actors,held);
  const predicted=d.preview(65,{...input,freeKg:{tanker:16000}});
  assert.equal(predicted[0].phase,'delivered');
  assert.equal(d.preview(65,input)[0].phase,'paused');
  predicted[0].surface.water=0;
  assert.deepEqual(d.actors,held);
  assert.equal(calls,0);
  d.sample(1694.5+.24,input);
  assert.equal(d.actors[0].thrust,0);
  d.sample(1694.5+.34,input);
  assert.ok(d.actors[0].thrust>0&&d.actors[0].thrust<.22);
  d.sample(1694.5+65,input);
  const paid=structuredClone(d.actors),count=calls;
  d.sample(1694.5+65,input);
  assert.deepEqual(d.actors,paid);assert.equal(calls,count);
  close(paid[0].contact.time,predicted[0].contact.time);
  assert.equal(d.request('tanker'),false);assert.equal(d.request('other'),false);
});

test('Thinning air, vacuum and sidewind all allow controlled arrivals using finite supplies',()=>{
  const a=both(),v=both();
  const books={tanker:0,cargo:0};
  // A fixture only. Live density and wind belong to the host Ring air model.
  let queries=0,peakWash=0;
  const atmosphere=(s,c,h)=>{
    assert.ok(h<300&&Math.abs(c)<500);queries++;
    return {rho:1.22*(1-h/300),along:2.7,across:-3.3,up:.3};
  };
  const input={...free,airAt:atmosphere,accept:(kind,kg,id,seconds,tick)=>{
    const q=a.actors.find(q=>q.id===id);
    assert.ok(q.supported&&q.locked&&q.thrust===0&&q.link===1&&q.ready);
    close(seconds,tick*DT);
    assert.ok(tick*DT-q.contact.time>=4.48);
    assert.ok(kg>0&&kg<=STANDS18[kind].flow*DT+1e-8);
    books[kind]+=kg;return kg;
  }};
  a.sample(2,input);v.sample(2,free);
  assert.equal(queries,0);
  assert.deepEqual(a.actors,v.actors);
  for(let i=101;i<=3100;i++){
    a.sample(i*DT,input);
    for(const q of a.actors){
      const b=STANDS18[q.kind];
      assert.ok(q.thrust>=0&&q.thrust<=1+1e-12&&q.prop>=0&&q.payload>=0);
      close(q.mass,q.dry+q.prop+q.payload);
      close(q.prop+q.burned,b.prop);
      close(q.payload+books[q.kind],b.payload);
      if(!q.contact)assert.equal(q.delivered,0);
      peakWash=Math.max(peakWash,q.surface.wash);
      const m=q.surface;
      close(m.dust+m.dustLifted,13);close(m.water+m.waterLifted,38);
    }
  }
  v.sample(62,{...free,accept:receive});
  assert.ok(queries>1500&&peakWash>.1);
  for(const q of a.actors){
    const b=STANDS18[q.kind],vac=v.actors.find(p=>p.kind===q.kind);
    assert.equal(q.phase,'delivered');assert.equal(vac.phase,'delivered');
    assert.ok(q.contact.fraction>0&&q.contact.fraction<1);
    assert.ok(q.contact.sink>.25&&q.contact.sink<.9);
    assert.ok(q.contact.slip<.05&&q.distance<.05);
    assert.ok(q.contact.time>20&&q.contact.time<30);
    assert.equal(q.starts,1);assert.ok(q.prop>.38*b.prop);
    assert.equal(q.payload,0);close(books[q.kind],b.payload);
    close(vac.surface.dustLifted,0);close(vac.surface.waterLifted,0);
    assert.ok(q.surface.dustLifted>0&&q.surface.waterLifted>0);
    assert.ok(vac.prop<q.prop);
    const [d,y]=shoe18(q.gear);
    for(const [x,z] of FOOT18)close(point18(q,basis18(q),x*d,y,z*d)[2],0);
  }
});

test('The real depot closes both manifests exactly once and stamps the station clock in seconds',()=>{
  const d=both(),depot=new Depot17(),input={...free,accept:depot.accept.bind(depot)};
  d.sample(60,input);
  for(const q of d.actors){
    assert.equal(q.phase,'delivered');assert.equal(q.payload,0);
    assert.equal(depot.accept(q.kind,.01,q.id,65),0);
  }
  close(depot.stock,START17+16000);close(depot.cargo,6000);
  assert.equal(depot.receipt.length,4);
  assert.ok(depot.receipt.every(r=>r.t>25&&r.t<60));
  assert.equal(depot.receipt.filter(r=>r.kind==='Delivery').length,2);
  d.sample(72,input);assert.equal(depot.receipt.length,4);
});

test('A capped depot stops the line and retains all unaccepted cargo through an interruption',()=>{
  const d=both(),stocks={tanker:0,cargo:0},cap={tanker:1733.57,cargo:733};
  const input={...free,accept:(k,x)=>{
    const kg=Math.min(cap[k]-stocks[k],x);stocks[k]+=kg;return kg;
  }};
  d.sample(40,input);
  for(const q of d.actors){
    assert.equal(q.phase,'paused');close(q.delivered,cap[q.kind]);
    close(q.payload+stocks[q.kind],STANDS18[q.kind].payload);
  }
  cap.tanker=16000;cap.cargo=6000;
  d.sample(42,{...input,...observerAt('walker')});
  assert.equal(d.actors[0].phase,'paused');close(stocks.tanker,1733.57);
  assert.ok(stocks.cargo>733);
  d.sample(80,input);
  close(stocks.cargo,6000);close(stocks.tanker,16000);
  for(const q of d.actors)assert.equal(q.phase,'delivered');
});

test('A crossing vehicle, a walker or unknown link can hold dispatch. A blocked final costs a real climb',()=>{
  const d=new Booster18();d.request('tanker');d.sample(0);
  const primary=observerAt('walker');
  const closing={sectorS:160,c:-170,height:12,along:-29};
  const occupied=[primary,observerAt('deck'),{...free,ships:[closing]},{...free,link:false}];
  for(let i=0;i<occupied.length;i++){
    const [q]=d.sample(i+1,occupied[i]);
    assert.equal(q.phase,'held');assert.equal(q.visible,false);close(q.prop,tanker.prop);
  }
  d.sample(24,free);
  const p=structuredClone(d.actors[0]);
  const [q]=d.sample(24+DT,primary);
  assert.equal(q.phase,'go-around');assert.ok(Math.abs(q.h-p.h)<.3);
  d.sample(25,primary);
  d.sample(30,free);
  assert.ok(q.vh>1&&q.h>p.h+10);
  d.sample(82,{...free,accept:receive});
  assert.equal(q.phase,'delivered');assert.equal(q.goArounds,1);
  assert.ok(q.prop<2500&&q.contact.time>40);
});

test('A prolonged closure physically diverts. Crash, unlocked legs, player miss and practice do not deliver',()=>{
  const fly=(args,practice=false)=>{
    const d=new Booster18({practice});d.request('tanker');d.sample(0);d.sample(12,free);
    const [q]=d.sample(75,{...args,accept:()=>assert.fail('unauthorised transfer')});
    assert.equal(q.payload,tanker.payload);assert.ok(q.contact);
    return q;
  };
  const diverted=fly(observerAt('walker'));
  assert.equal(diverted.phase,'missed');assert.ok(diverted.supported);
  close(diverted.c,-229,.1);
  const blocked=fly({controls:{abort:true}});
  assert.equal(blocked.phase,'missed');assert.ok(blocked.divert);
  const impact=fly({controls:{cut:true}});
  assert.equal(impact.phase,'impact');assert.ok(impact.damage);
  assert.ok(impact.contact.sink>10);
  assert.equal(fly({controls:{gear:false}}).contact.locked,false);
  assert.equal(fly({controls:{mode:'assist',along:1}}).phase,'missed');
  assert.equal(fly({},true).phase,'landed');
});

test('Batching a walk clock gives the same landing and receipts as individual steps',()=>{
  const inputs={...free,accept:receive},a=both(),b=both();
  a.sample(64,inputs);
  for(let i=1;i<=3200;i++)b.sample(i*DT,inputs);
  assert.deepEqual(a.actors,b.actors);assert.deepEqual(a.events,b.events);
});

test('Last-instant occupancy cannot turn into a valid receipt after the obstruction clears',()=>{
  const d=new Booster18();d.request('tanker');d.sample(0);d.sample(24.8,free);
  const [q]=d.sample(24.84,observerAt('walker'));
  assert.ok(q.contact&&q.contact.miss);
  d.sample(63,{...free,accept:()=>assert.fail('No credit on a rejected approach')});
  assert.equal(q.phase,'missed');assert.equal(q.delivered,0);
});

test('A failed freight ship remains an obstruction to the second arrival independent of iteration order',()=>{
  const a=both(),b=both();
  b.actors.reverse();
  for(const d of [a,b]){
    d.sample(70,{...free,controls:{kind:'cargo',cut:true},accept:()=>assert.fail('No safe landing')});
    const freight=d.actors.find(q=>q.kind==='cargo'),fluid=d.actors.find(q=>q.kind==='tanker');
    assert.equal(freight.phase,'impact');assert.equal(fluid.phase,'missed');
    assert.equal(fluid.goArounds,1);assert.equal(fluid.divert,true);
    assert.ok(Math.hypot(freight.s-fluid.s,freight.c-fluid.c)>35);
    let seen=0;
    d.tracks(freight.s,freight.c,freight.h,8,()=>seen++);
    assert.ok(seen>8);
  }
  assert.deepEqual(a.actors,b.actors.reverse());
});

test('Manual flight has bounded steering, finite ignition and genuine dry-engine outcomes',()=>{
  const d=new Booster18({practice:true});d.request('tanker','manual');d.sample(0);
  const [q]=d.sample(.8,{controls:{throttle:.82,along:1,across:1}});
  assert.ok(q.thrust>.8&&q.thrust<.83);
  assert.ok(Math.hypot(q.tiltS,q.tiltC)<=22*Math.PI/180+1e-10);
  for(const t of [1,1.6,2.2]){
    d.sample(t,{controls:{cut:true}});
    d.sample(t+.4,{controls:{throttle:.58}});
  }
  assert.equal(q.starts,3);assert.equal(q.thrust,0);
  assert.match(q.reason,/cartridges/);
  d.sample(65);assert.equal(q.phase,'impact');
  const empty=both(),other=empty.actors[0];
  other.prop=.25;other.mass=other.dry+other.payload+other.prop;
  empty.sample(30);
  assert.equal(other.prop,0);close(other.burned,.25);
  assert.equal(other.phase,'impact');assert.equal(other.delivered,0);
});

test('A failed off-stand descent stops at the walkway or rail before reaching bare deck',()=>{
  for(const [controls,object] of [[{cut:true},'walkway'],[{mode:'manual',throttle:.6},'freight rail']]){
    const d=new Booster18();d.request('tanker');d.sample(0);
    const [q]=d.sample(42,{controls,accept:()=>assert.fail('Impact cannot unload')});
    assert.equal(q.phase,'impact');assert.equal(q.contact.object,object);
    assert.ok(q.contact.fraction>0&&q.contact.fraction<=1);
    assert.ok(q.clearance>0);
    assert.equal(q.payload,tanker.payload);assert.equal(q.thrust,0);
  }
});

test('Both stands clear the walk structures, crew lanes and marked taxi route and face the real lookout',()=>{
  const obstacles=standing().concat(STRUCTURE.map(o=>({what:o.kind,
    s0:o.s-PAD-o.l/2,s1:o.s-PAD+o.l/2,c0:o.c-o.w/2,c1:o.c+o.w/2,h0:o.h0,h1:o.h1})));
  const eye=inRing(OVERLOOK.s-PAD,OVERLOOK.c,VIEW.floor+1.66);
  for(const b of Object.values(STANDS18)){
    assert.ok(Math.abs(b.sectorS)+b.radius<HALF_S&&Math.abs(b.c)+b.radius<HALF_C);
    const dist=(s,c)=>Math.hypot(s-b.sectorS,c-b.c);
    for(const q of obstacles){
      const nearest=c=>Math.hypot(Math.max(q.s0-b.sectorS,b.sectorS-q.s1,0),Math.max(q.c0-c,c-q.c1,0));
      assert.ok(nearest(b.c)>80,q.what);
      assert.ok(nearest(b.c-59)>40,q.what);
    }
    for(const l of flush())assert.ok(dist(l.s,l.c)>47);
    for(let t=0;t<480;t+=4){
      const day=dayCrew(t);
      for(const q of [...day.trucks,...day.people])assert.ok(dist(q.s,q.c)>45);
      for(let i=0;i<3;i++){
        const crew=padCrew(i,t,{s:PADS[i],c:0,heading:Math.PI});
        for(const q of [...crew.trucks,...crew.people])assert.ok(dist(q.s,q.c)>90);
      }
    }
    for(const h of [.12,9.5,21.85,110,424]){
      const at=inRing(b.sectorS,b.c,h);
      for(let i=0;i<640;i++){
        const [s,c,z]=onDeck(eye.map((x,j)=>x+(at[j]-x)*i/640));
        const blocker=obstacles.find(o=>o.s0<=s&&s<=o.s1&&o.c0<=c&&c<=o.c1&&o.h0<=z&&z<=o.h1);
        assert.equal(blocker?.what,undefined);
      }
    }
  }
});
