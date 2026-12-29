import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DT,RING} from '../src/core.js';
import {CIRCUIT,delta} from '../src/districts.js';
import {WALK,WHERE} from '../src/walk-core.js';
import {lineWords26} from '../src/line26-words.js';
import {GUIDE26,STOPS26,stops26,stopAt26,withLine26,journey26,ride26} from '../src/line26-plan.js';
import {Line26,clearLanding26,trafficBlocked26} from '../src/line26.js';

const almost=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<tol,x+' versus '+y);
const {homestead:H,gateway:G,riviera:V}=STOPS26;
function* pairs(){
  for(const a of stops26)for(const b of stops26)if(a!==b)yield [a,b];
}

test('all six routes fit the elevated corridor and meet their stop at rest',()=>{
  for(const [a,b] of pairs()){
    const m=journey26(a.id,b.id);
    assert.ok(m.duration<180&&m.duration>0);
    assert.equal(m.ticks*DT,m.duration);
    almost(m.dockTick*DT,m.dock);
    const stages=new Set();
    for(const empty of [false,true]){
      let prior=ride26(m,-50,empty),travel=0;
      assert.equal(prior.s,empty?b.s:a.s);
      assert.equal(prior.c,empty?b.c:a.c);
      assert.equal(prior.open,1);
      assert.equal(prior.speed,0);
      for(let i=1;i<=m.ticks;i++){
        const p=ride26(m,i*DT,empty),ds=delta(p.s,prior.s);
        stages.add(p.stage);
        assert.ok(p.h>=.095-1e-9&&p.h<=61.3&&p.c<=411&&p.s>=0&&p.s<CIRCUIT);
        assert.ok(Math.hypot(ds,p.c-prior.c,p.h-prior.h)<105.001*DT);
        assert.ok(Math.hypot(p.as,p.ac,p.ah)<7);
        assert.ok(Math.abs(p.speed-prior.speed)<7*DT);
        assert.ok(p.open>=0&&p.open<=1);
        if(p.open>0){almost(p.h,GUIDE26.platform);almost(p.speed,0);}
        if(p.stage==='rail'){
          assert.equal(p.c,411);
          assert.equal(p.h+WALK.eye,empty?57:63);
          assert.ok(p.ds*(empty?-1:1)*m.along>=0);
        }
        if(!empty){
          const q=ride26(m,i*DT,true);
          // The empty car physically goes back on the lower guide. A
          // coincident horizontal position never implies shared volume.
          assert.ok(Math.abs(delta(p.s,q.s))>7||Math.abs(q.c-p.c)>4.2||Math.abs(q.h-p.h)>5.99);
        }
        travel+=ds;prior=p;
      }
      almost(travel,m.along*(empty?-1:1));
      assert.equal(prior.s,empty?a.s:b.s);assert.equal(prior.c,empty?a.c:b.c);
      almost(prior.open,1);almost(prior.speed,0);almost(prior.h,GUIDE26.platform);
    }
    assert.deepEqual([...stages],['close','rise','join','rail','exit','lower','open']);
  }
  for(const b of stops26)assert.equal(journey26(b.id,b.id),null);
  for(const id of ['toString','__proto__','',0,null,undefined,'exchange'])
    assert.equal(journey26('gateway',id),null);
});

test('the velocity ramp joins every stage with zero acceleration, including reverse and spoke zero',()=>{
  for(const [a,b] of pairs()){
    const m=journey26(a.id,b.id);
    for(const t of [0,m.rise,m.join,m.leave,m.brake,m.lower,m.dock,m.duration]){
      const p=ride26(m,t);
      almost(p.speed,0);almost(Math.hypot(p.as,p.ac,p.ah),0);
    }
    for(let t=.18;t<m.duration;t+=.25){
      const e=.0001,p=ride26(m,t),l=ride26(m,t-e),r=ride26(m,t+e);
      almost(delta(r.s,l.s)/(2*e),p.ds,1e-5);
      almost((r.c-l.c)/(2*e),p.dc,1e-5);almost((r.h-l.h)/(2*e),p.dh,1e-5);
    }
  }
});

function guest(b=H){
  const o={t:2,s:b.s,c:b.c,h:GUIDE26.platform,ground:1,where:WHERE.floor,breath:1,open:1,speed:0};
  const ctx26={traffic15:{ships:[]},port17:{freight:{actors:[]}}};
  const core={o,controls(){},put(s,c){o.s=s;o.c=c;return true;}};
  const land={plan:withLine26({groundAt:()=>0,wetAt:()=>-10,solids:()=>[]}),round(){}};
  const v={core,land,ctx26,warp:3,on:true,look:{heading:.42,pitch:-.19}};
  const line=new Line26();
  const step=n=>{o.t+=n*DT;return line.step(v,n);};
  return {o,core,v,line,step,land,ctx26};
}

test('native floor ownership, cabin aperture and handoffs are prerequisites for a ride',()=>{
  const {o,v,line,ctx26}=guest();
  assert.equal(stopAt26(H.threshold),null);assert.equal(stopAt26(H.board),null);
  assert.equal(line.canBoard(v),true);
  const cases=[{open:0},{where:WHERE.hub},{where:WHERE.lift},{climbing:1},{breath:.6},
    {speed:NaN},{t:NaN},{aboard:1},{wading:1},{ground:0},{h:3.12},{c:H.c+1.29},{s:H.s+2.47}];
  for(const [target,variants] of [[o,cases],[v,[{on:false},{reading:1},{readingOn:true},{rescue14:true},
    {arrival:{clock:{playing:true}}},{eva:{active:true}}]],[ctx26,[{walk:{ringLine:{active:true}}},
      {service25:{active:true}},{home24:{active:true}},{direct07:{active:true}},{xr:{review:{active:true}}}]]]){
    for(const changed of variants){
      const key=Object.keys(changed)[0],previous=target[key];
      Object.assign(target,changed);
      assert.equal(line.start(v,G.id).ok,false,key);assert.equal(line.active,false);
      target[key]=previous;
    }
  }
  assert.equal(line.start(v,'exchange').ok,false);
  assert.equal(line.start(v,V.id).ok,true);
  assert.equal(v.warp,1);
  assert.equal(line.start(v,G.id).ok,false);
  const held={...v.look,use:true,jump:true,fwd:1,right:.75,run:true,drop:true,toss:12};
  line.controls(v,held);
  assert.deepEqual(held,{...v.look,use:false,jump:false,fwd:0,right:0,run:false,drop:false,toss:0});
  line.stop(v);
  assert.equal(v.warp,3);assert.equal(line.active,false);
});

test('preflight checks include the entire route, another occupied lift and a live supply ship',()=>{
  const {o,v,line,ctx26}=guest();
  const j=journey26(H.id,V.id);
  const invalid={s:NaN,c:48,h:0};
  for(const q of [{s:0,c:411,h:57},{s:G.s,c:433,h:63},{s:V.s,c:323,h:61},
    {s:H.s,c:210,h:4},{s:V.s,c:V.c,h:2},invalid]){
    ctx26.traffic15.ships=[q];
    assert.ok(trafficBlocked26(v,j));
    assert.equal(line.start(v,V.id).ok,false);
  }
  ctx26.traffic15.ships=[{s:G.s,c:0,h:9}];
  ctx26.port17.freight.actors=[{s:H.s,c:H.c,h:7,visible:true}];
  assert.equal(line.start(v,V.id).ok,false);
  ctx26.port17.freight.actors[0].visible=false;
  Object.assign(o,{craft:1,craftS:V.s,craftC:V.c});
  assert.equal(line.start(v,V.id).ok,false);
  o.craftS=2618;o.craftC=0;
  assert.ok(line.start(v,V.id).ok);
});

test('a blocked doorway, wet paving, missing terrain or tile overflow prevents dispatch',()=>{
  const {v,land}=guest();
  const bench={s:V.s,c:V.threshold.c-.09,w:.3,l:.76,turn:.91,h0:0,h1:1.3};
  const original=land.plan;
  assert.ok(clearLanding26(v,V));
  for(const variation of [
    {wetAt:(s,c)=>c<V.c-3?.1:-2},{groundAt:()=>NaN},{groundAt:()=>.55},
    {solids:()=>[bench]},{solids:()=>[{s:V.s,c:V.c-4.82,r:.2,h1:3}]},
    {solids:()=>Array.from({length:WALK.tileSolids+1},()=>({...bench,s:V.s+5}))}
  ]){
    land.plan={...original,...variation};
    assert.equal(clearLanding26(v,V),false);
  }
  land.plan=original;
  v.world={plan:{place:{treesNear:()=>[{}]}}};
  assert.equal(clearLanding26(v,V),false);
});

test('blocked landing keeps doors closed and retries only on a new accepted step',()=>{
  const {o,core,v,line,step,land}=guest();
  o.s+=.36;o.c-=.97;
  const start={...o},where=[];
  land.round=(s,c)=>where.push([s,c]);
  assert.ok(line.start(v,V.id).ok);
  const {dockTick}=line.trip;
  const put=core.put;
  core.put=()=>false;
  assert.equal(step(dockTick+123).ok,false);
  assert.equal(line.active,true);assert.equal(line.pose.open,0);
  assert.deepEqual(where.at(-1),[start.s,start.c]);
  assert.equal(o.s,start.s);assert.equal(o.c,start.c);
  const here=line.view(v,o,.5);
  almost(here.s,V.s+.36);almost(here.c,V.c-.97);
  for(let i=0;i<10;i++)line.step(v,25);
  assert.equal(line.trip.tick,dockTick);
  assert.equal(where.length,2);
  core.put=put;
  step(1);assert.equal(line.trip.tick,dockTick+1);
  assert.ok(line.pose.open>0&&line.pose.open<.01);
  assert.ok(step(60).ok);
  almost(o.s,here.s);almost(o.c,here.c);
  assert.equal(line.active,false);assert.equal(line.cars[V.id],0);assert.equal(line.cars[H.id],2);
  assert.deepEqual(v.look,{heading:.42,pitch:-.19});
});

test('exposure follows station-relative velocity and a rotating eye, independent of render cadence',()=>{
  for(const [a,b] of pairs()){
    const {o,v,line,step,ctx26}=guest(a);
    o.s+=1.72;o.c+=.5;
    assert.ok(line.start(v,b.id).ok);
    const m=line.trip;
    step(Math.round((m.leave+m.run.duration/2)/DT));
    const eye=line.view(v,o,1),at=m.tick;
    const angle=Math.atan2(eye.eyeX,eye.eyeZ);
    almost(delta(angle*RING.floor,eye.s),0);
    almost(eye.eyeY,411.5);
    almost(eye.feltH,-eye.r*(RING.spin+eye.vs/eye.r)**2);
    assert.ok(m.along>0?eye.g>1.9:eye.g<.4);
    for(let i=0;i<200;i++)line.view(v,o,i%10/10);
    assert.equal(m.tick,at);assert.equal(o.s,a.s+1.72);assert.equal(o.c,a.c+.5);
    const {s,c,h}=line.pose;
    ctx26.traffic15.ships=[{s,c,h}];
    step(1);
    assert.ok(m.held);assert.equal(line.pose.speed,0);assert.equal(m.tick,at);
    ctx26.traffic15.ships=[];
    step(1);
    assert.equal(m.tick,at+1);assert.ok(!m.held);
  }
});

test('all seats display human-readable local instructions in each game language',()=>{
  for(const key of Object.keys(lineWords26('en'))){
    for(const lang of ['zh-Hans','es']){
      const s=lineWords26(lang)[key];
      assert.ok(s.length>0&&s!=='undefined');
      if(lang==='zh-Hans')assert.match(s,/\p{Script=Han}/u);
    }
  }
});
