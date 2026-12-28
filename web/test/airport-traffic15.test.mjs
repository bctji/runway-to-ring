// Web 15 · Motion and operational promises for local KDFW traffic. MIT.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AirportTraffic15, AIRCRAFT15} from '../src/airport-traffic15.js';
import {DT, START} from '../src/core.js';
import {RE} from '../src/frames.js';
import {pavement, within} from '../src/airfield-plan.js';
import {fleetAnchors15,dimensions15} from '../src/fleet-view15-geometry.js';

const field=pavement(START.lat,START.lon);
const asphalt=id=>field.find(q=>q.runway===id&&q.kind==='asphalt');
const clear={siteE:0,siteN:-8530,siteU:640};
const blocked={siteE:0,siteN:0,siteU:2.9};
const pose=(traffic,t,id=1510,own=clear)=>traffic.sample(t,own).find(a=>a.id===id);
const az=(a,b)=>Math.abs((a-b+540)%360-180);
const distance=(a,b)=>Math.hypot(a.e-b.e,a.n-b.n,a.h-b.h);
const along=(r,a)=>(a.e-r.e)*r.way[0]+(a.n-r.n)*r.way[1]+r.l;
const right=(r,a)=>(a.e-r.e)*r.way[1]-(a.n-r.n)*r.way[0];
const near=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<=tol,`${a} versus ${b} within ${tol}`);
const runwayAt=(id,s,x=0)=>{
  const r=asphalt(id);
  return {siteE:r.e+r.way[0]*(s-r.l)+r.way[1]*x,
    siteN:r.n+r.way[1]*(s-r.l)-r.way[0]*x,siteU:2.9};
};

test('17C opens with nearby parallel motion, identifiable traffic and an unobstructed launch',()=>{
  const traffic=new AirportTraffic15(), opening=traffic.sample(0,blocked);
  assert.equal(opening.length,10);
  assert.equal(new Set(opening.map(a=>a.id)).size,opening.length);
  assert.equal(new Set(opening.map(a=>a.callsign)).size,opening.length);
  assert.deepEqual(new Set(opening.map(a=>a.kind)),new Set(['jet','regional','heavy']));
  assert.ok(opening.filter(a=>a.n<0&&Math.hypot(a.e,a.n)<2400&&a.speed>3).length>=3);
  assert.ok(opening.some(a=>a.phase==='taxi'&&a.runway==='17R'));
  assert.ok(opening.some(a=>a.phase==='final'&&a.runway==='17L'));
  const first=opening.find(a=>a.runway==='17R'&&a.phase==='roll');
  assert.ok(first&&first.e< -350&&first.e> -380);
  const rotate=pose(traffic,18,first.id,blocked);
  assert.ok(rotate.speed>first.speed&&rotate.pitch>0&&rotate.gear===1);
  const climb=pose(traffic,32,first.id,blocked);
  assert.ok(climb.agl>60&&climb.gear===0&&climb.phase==='climb');
  for(let t=32;t<=300;t+=.5)for(const a of traffic.sample(t,blocked)){
    const r=asphalt('17C'),s=along(r,a);
    if(s> -700&&s<r.l*2+1800)assert.ok(Math.abs(right(r,a))>300,`${t}s: ${a.callsign}`);
  }
});

test('runway direction aliases see the same stationary obstruction, wake interval and subsequent grant',()=>{
  for(const own of [blocked,runwayAt('17C',4080),{...blocked,crashed:1}]){
    const c=new AirportTraffic15();
    assert.equal(pose(c,84,1510,own).phase,'holding');
    assert.equal(c.runwayStatus('35C').occupied,true);
    assert.deepEqual(c.runwayStatus('17C'),c.runwayStatus('35C'));
    for(const t of [150,300,600,900])assert.equal(pose(c,t,1510,own).phase,'holding');
    pose(c,901);
    assert.equal(c.runwayStatus().occupied,false);
    assert.equal(c.runwayStatus().wakeUntil,931);
    assert.equal(c.runwayStatus().blocked,true);
    const a=pose(c,1090);
    assert.equal(a.phase,'final');
    assert.equal(c.runwayStatus().approach,a.id);
  }
  const c=new AirportTraffic15();
  pose(c,0,1510,blocked); pose(c,55); // just inside the buffer at T+84
  assert.equal(pose(c,84).phase,'holding');
  c.reset();
  pose(c,0,1510,blocked); pose(c,54);
  assert.equal(pose(c,84).phase,'final');
});

test('a late incursion revokes the approach and flies through the sink into a new circuit',()=>{
  const c=new AirportTraffic15();
  pose(c,0);
  const at=205, prior=pose(c,at-DT);
  const expected=c.preview(at,clear).find(a=>a.id===1510);
  const missed=pose(c,at,1510,blocked);
  assert.equal(missed.phase,'go-around');
  assert.equal(c.runwayStatus().approach,null);
  near(distance(missed,expected),0);
  near(missed.pitch,expected.pitch);
  near(missed.speed,expected.speed);
  near(missed.gear,expected.gear);
  const after=pose(c,at+DT,1510,blocked);
  assert.ok(after.agl<missed.agl);
  near(missed.agl-prior.agl,after.agl-missed.agl,.002);
  assert.ok(pose(c,at+10,1510,blocked).agl>missed.agl+30);
  assert.equal(pose(c,at+14,1510,blocked).gear,0);
  const seen=new Set();
  for(let t=220;t<1200;t+=.5)seen.add(pose(c,t).phase);
  for(const phase of ['go-around','crosswind','downwind','base','final','flare','rollout'])
    assert.ok(seen.has(phase),phase);
});

test('an occupied parallel holds a taxiing jet behind the bar until release',()=>{
  const c=new AirportTraffic15(), own=runwayAt('17R',50);
  const first=pose(c,110,1502,own),last=pose(c,240,1502,own);
  assert.equal(first.phase,'hold');
  assert.equal(last.phase,'hold');
  near(first.speed,0);
  near(distance(first,last),0);
  const r=asphalt('17R');
  assert.ok(right(r,last)-AIRCRAFT15.jet.length/2>r.a+75);
  assert.equal(pose(c,241,1502).phase,'hold');
  assert.equal(pose(c,270,1502).phase,'hold');
  assert.equal(pose(c,277,1502).phase,'lineup');
  const release=c.events(64).find(e=>e.id===1502&&e.kind==='release');
  assert.ok(release&&release.t>=271&&release.t<=277); // 30 s to clear, up to 6 s for the next request
  assert.equal(pose(c,330,1502).phase,'roll');
});

test('a departure rejects the roll, takes actual stopping room and restarts where it stopped',()=>{
  const c=new AirportTraffic15(),own=runwayAt('17R',1150),r=asphalt('17R');
  pose(c,0,1501);
  const before=pose(c,2,1501,own);
  assert.equal(before.phase,'braking');
  const moving=pose(c,7,1501,own);
  near(moving.speed,before.speed-18);
  const stopped=pose(c,30,1501,own);
  assert.equal(stopped.phase,'stopped');
  assert.equal(stopped.speed,0);
  near(along(r,stopped)-along(r,before),before.speed**2/(2*3.6));
  assert.equal(c.runwayStatus('35L').stopped,1501);
  assert.ok(along(r,stopped)+AIRCRAFT15.jet.length/2<1150);
  near(distance(stopped,pose(c,180,1501,own)),0);
  near(distance(stopped,pose(c,181,1501)),0);
  assert.equal(pose(c,225,1502).phase,'hold','a second departure cannot line up under the first');
  const resumed=pose(c,225,1501);
  assert.equal(resumed.phase,'roll');
  assert.ok(along(r,resumed)>along(r,stopped)&&resumed.speed>12);
  assert.equal(pose(c,255,1501).phase,'climb');
  assert.equal(pose(c,285,1502).phase,'lineup');
});

test('after the final escape point the arriving crew brakes, holds and taxis to the same exit',()=>{
  const c=new AirportTraffic15(),own=runwayAt('17C',1720);
  pose(c,0);
  assert.equal(pose(c,210,1510,own).phase,'flare');
  assert.equal(pose(c,220,1510,own).phase,'braking');
  const stop=pose(c,240,1510,own);
  assert.equal(stop.phase,'stopped');
  assert.ok(along(asphalt('17C'),stop)<1200);
  near(distance(stop,pose(c,290)),0);
  assert.equal(pose(c,345).phase,'taxi');
  const exit=pose(c,410);
  assert.equal(exit.phase,'exit');
  assert.ok(right(asphalt('17C'),exit)<-5);
});

test('sampling and preview preserve history, tick grouping and isolated snapshots',()=>{
  const a=new AirportTraffic15(),b=new AirportTraffic15();
  const writes=a.sample(0,blocked);
  writes[0].n=888;writes.length=1;
  assert.deepEqual(a.sample(.001,blocked),b.sample(0,blocked));
  const check=a.preview(1400,clear);
  check[2].phase='fake';
  assert.deepEqual(a.sample(0,blocked),b.sample(0,blocked));
  for(let i=1;i<4200;i++)a.sample(i*DT,blocked);
  assert.deepEqual(a.sample(84,clear),b.sample(84,clear));
  for(let i=85;i<=850;i++)a.sample(i,clear);
  assert.deepEqual(a.sample(850,clear),b.sample(850,clear));
  assert.deepEqual(a.events(64),b.events(64));
  assert.deepEqual(a.sample(0,blocked),new AirportTraffic15().sample(0,blocked));
});

test('clearance, readback and actual authority occur separately and the board cannot change them',()=>{
  const c=new AirportTraffic15(), log=()=>c.events(64).filter(e=>e.id===1510);
  assert.equal(pose(c,80).clearance,'Clearance issued');
  assert.equal(c.runwayStatus('17C').approach,null);
  const readback=pose(c,82);
  assert.equal(readback.clearance,'Acknowledged');
  assert.equal(readback.eta,null);
  assert.deepEqual(log().map(m=>[m.kind,m.role,m.tick]),[
    ['clearance','tower',4000],['readback','pilot',4100]]);
  const before=c.events(64);
  c.preview(900,blocked);
  const copy=c.events(64);copy[0].text='changed';copy.pop();
  assert.deepEqual(c.events(64),before);
  const final=pose(c,84);
  assert.equal(final.direction,'arrival');
  assert.equal(final.attempt,1);
  assert.equal(final.phase,'final');
  assert.ok(final.eta>214&&final.eta<215);
  assert.equal(log().at(-1).kind,'release');
  assert.equal(pose(c,final.eta-DT).phase,'flare');
  assert.equal(pose(c,final.eta).phase,'rollout');
  assert.equal(log().at(-1).kind,'touchdown');
  assert.equal(log().at(-1).t,final.eta);
  assert.equal(c.runwayStatus().traffic,1510);
  pose(c,final.eta+85);
  assert.equal(log().at(-1).kind,'vacated');
  assert.equal(c.runwayStatus().occupied,false);
  const all=c.events(64);
  assert.ok(all.every((e,i)=>e.text.includes(e.callsign)&&(!i||e.tick>=all[i-1].tick)));
  assert.equal(new Set(all.map(e=>e.key)).size,all.length);
  assert.deepEqual(c.events(1),all.slice(-1));
  assert.deepEqual(c.events(0),[]);
});

test('an incursion after the readback cancels entry, with no false release or touchdown',()=>{
  const c=new AirportTraffic15();
  assert.equal(pose(c,82).clearance,'Acknowledged');
  const hold=pose(c,84,1510,blocked);
  assert.equal(hold.phase,'holding');
  assert.equal(hold.eta,null);
  assert.equal(hold.attempt,0);
  pose(c,220,1510,blocked);
  const log=c.events(64).filter(e=>e.id===1510);
  assert.deepEqual(log.map(e=>e.kind),['clearance','readback','hold']);
  assert.match(log[2].text,/Cancel clearance/);
  assert.equal(c.runwayStatus().approach,null);
});

test('a full holding turn ends between samples: an incursion on the accepted tick wins',()=>{
  const c=new AirportTraffic15();
  pose(c,84,1510,blocked);
  pose(c,105);
  const next=84+Math.ceil((2*Math.PI*1700/66)/DT)*DT;
  assert.equal(pose(c,next-DT).clearance,'Acknowledged');
  assert.equal(pose(c,next,1510,blocked).phase,'holding');
  const log=c.events(64).filter(e=>e.id===1510);
  assert.equal(log.at(-1).kind,'hold');
  assert.ok(!log.some(e=>['release','go-around'].includes(e.kind)));
});

test('continuous circuits, real pavement, plausible speeds and separation on the live field',ctx=>{
  const c=new AirportTraffic15(), step=DT;
  const ids=c.sample(0,clear).map(a=>a.id);
  const phases=ids.map(()=>new Set());
  const roads=Object.fromEntries(['17C','17R','17L','18R','18L'].map(id=>
    [id,field.filter(q=>q.runway===id&&['asphalt','taxiway'].includes(q.kind))]));
  let prev=null,closest=Infinity,pair;
  for(let k=0;k<=2700/step;k++) {
    const t=k*step,planes=c.sample(t,clear);
    assert.equal(planes.length,ids.length);
    for(let i=0;i<planes.length;i++) {
      const a=planes[i],r=roads[a.runway],g=AIRCRAFT15[a.kind];
      assert.equal(a.id,ids[i]);
      phases[i].add(a.phase);
      assert.ok(a.heading>=0&&a.heading<360&&a.gear>=0&&a.gear<=1&&a.speed>=0&&a.speed<100);
      assert.ok(Math.abs(a.bank)<29&&a.agl>=g.center-1e-6);
      near(a.h+(a.e*a.e+a.n*a.n)/(2*RE),a.agl);
      if(a.gear===1&&a.agl<g.center+.55){
        assert.ok(r.some(q=>within(q,a.e,a.n,.01)),`${t}: ${a.callsign} off the taxiways`);
        const pitch=a.pitch*Math.PI/180;
        assert.ok(a.agl+g.rear*Math.sin(pitch)-g.center*Math.cos(pitch)>-1e-6);
      }
      if(prev){
        const b=prev[i],groundSpeed=Math.hypot(a.e-b.e,a.n-b.n)/step;
        near(groundSpeed,(a.speed+b.speed)/2,.10);
        assert.ok(Math.abs(a.h-b.h)/step<17);
        assert.ok(az(a.heading,b.heading)/step<11);
        assert.ok(Math.abs(a.speed-b.speed)/step<3);
        assert.ok(Math.abs(a.pitch-b.pitch)/step<3);
        assert.ok(Math.abs(a.bank-b.bank)/step<15);
        assert.ok(Math.abs(a.gear-b.gear)/step<.25);
      }
      for(let j=0;j<i;j++){
        const gap=distance(a,planes[j]);
        if(gap<closest){closest=gap;pair=[a.callsign,planes[j].callsign,t];}
      }
    }
    prev=planes;
  }
  ctx.diagnostic(`45 min at 50 Hz, minimum centre separation ${closest.toFixed(1)} m, pair ${pair}`);
  assert.ok(closest>100,`${pair} only ${closest}m`);
  for(const seen of phases)for(const phase of ['final','flare','rollout','exit','taxi','parked','hold','lineup','roll','climb','crosswind','downwind','base'])
    assert.ok(seen.has(phase),`${phase} missing from ${[...seen]}`);
});

test('an extended closure and release of each strip leaves the remaining traffic separated',ctx=>{
  let closest=Infinity,pair;
  for(const id of ['17C','17L','17R','18L','18R']) {
    const c=new AirportTraffic15(),obstruction=runwayAt(id,1800);
    for(let t=0;t<=4500;t+=.5){
      const planes=c.sample(t,t>=30&&t<1800?obstruction:clear);
      for(let i=0;i<planes.length;i++)for(let j=0;j<i;j++){
        const a=planes[i],b=planes[j];
        if(a.runway!==b.runway)continue;
        const gap=distance(a,b);
        if(gap<closest){closest=gap;pair=[id,a.callsign,b.callsign,t,a.phase,b.phase];}
      }
    }
  }
  ctx.diagnostic(`Five 75-minute closure exercises, closest same-strip pair ${pair} at ${closest.toFixed(1)} m`);
  assert.ok(closest>95,`${pair}: ${closest}`);
});

test('nose and main tyre centres follow painted pavement through each turn at 50 Hz',()=>{
  const c=new AirportTraffic15(), wheels={};
  for(const [kind,g] of Object.entries(AIRCRAFT15)){
    const d=dimensions15(kind);
    for(const key of ['length','span','height','center'])assert.equal(g[key],d[key]);
    wheels[kind]=fleetAnchors15(kind).wheels;
    near(Math.min(...wheels[kind].map(q=>q[0])),g.rear);
  }
  const checked=new Set();
  const roads=Object.fromEntries(['17C','17R','17L','18R','18L'].map(id=>
    [id,field.filter(q=>q.runway===id&&['asphalt','taxiway'].includes(q.kind))]));
  for(let i=0;i<=1000/DT;i++){
    const t=i*DT;
    for(const a of c.sample(t,clear)){
      if(!['taxi','lineup','exit','hold','parked'].includes(a.phase))continue;
      const angle=a.heading*Math.PI/180,s=Math.sin(angle),d=Math.cos(angle);
      checked.add(a.kind+'-'+a.phase);
      for(const [x,y] of wheels[a.kind]){
        const e=a.e+x*s+y*d,n=a.n+x*d-y*s;
        if(!roads[a.runway].some(p=>within(p,e,n)))
          assert.fail(`${a.callsign} ${a.phase} at ${t}s, tyre [${x},${y}] left pavement at ${e},${n}`);
      }
    }
  }
  assert.equal(checked.size,15);
});
