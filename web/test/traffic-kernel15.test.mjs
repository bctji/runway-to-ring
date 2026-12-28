import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAirspace} from '../src/airspace.js';
import {Traffic15} from '../src/traffic15.js';
import {visitHull15,axes15} from '../src/traffic-hull15.js';
import {DfwGuard} from '../src/dfw-guard.js';
import {rollThreat} from '../src/dfw-recovery.js';

for (const plain of [true,false]) {
  const label=plain?'fallback':'Wasm';
  test(label+' · DFW uses metres and sweeps both vehicles through the same time',()=>{
    const air=makeAirspace({plain,landscape:false,sites:[],flat:true,
      traffic(x,y,z,t,reach,send){send(1,1100,2250,7,10,0,1,1,'aircraft');}});
    const core={s:{siteE:1100,siteN:2210,siteU:7,t:0,qw:1,qx:0,qy:0,qz:0}};
    assert.equal(air.native,!plain);
    assert.equal(air.contact(core,[1100,2210,7],null),null);
    assert.equal(air.tracked,1);
    assert.equal(air.trafficSweep([1110,2240,7],[1110,2260,7],0,0,2).object,'aircraft');
    assert.equal(air.trafficSweep([1110,2240,7],[1110,2260,7],0,2,4),null);
    assert.equal(air.cellSweep([1100,2249,7],[1100,2251,7],.25).object,'aircraft');
    core.s.t=.02;
    assert.equal(air.contact(core,[1100,2290,7],[1100,2210,7]).object,'aircraft');
    air.reset();assert.equal(air.tracked,0);
  });
  test(label+' · a stopped aircraft retains a physical wing and braking works independently of the draw',()=>{
    const air=makeAirspace({plain,landscape:false,sites:[],flat:true,
      traffic(x,y,z,t,reach,send){visitHull15({id:1510,kind:'jet',heading:180,e:0,n:0,h:3,gear:1},false,send);}});
    const core={s:{siteE:0,siteN:-50,siteU:3,t:0,qw:1,qx:0,qy:0,qz:0}};
    air.contact(core,[0,-50,3],null);
    assert.equal(rollThreat(air,[0,-50,3],[0,20,0],[0,0,0],{mass:40000,throttle:0}).zone,'traffic');
    assert.equal(air.cellSweep([17,-3,3],[17,14,3],.3).object,'aircraft');
    assert.equal(air.cellSweep([25,-3,3],[25,14,3],.3),null);
  });
}
test('the visual basis and contacts agree at positive pitch and bank',()=>{
 const [f,r,d]=axes15(0,17,28),dot=(a,b)=>a.reduce((x,v,i)=>x+v*b[i],0);
 assert.ok(f[2]>0&&r[2]<0&&d[2]<0);
 for(const [a,b] of [[f,r],[r,d],[d,f]])assert.ok(Math.abs(dot(a,b))<1e-12);
});
test('airport observation does not invoke a renderer and filters distant aircraft',()=>{
 const t=new Traffic15(),s={siteE:0,siteN:0,siteU:2.9,t:0},ids=new Set();
 t.airportTracks(0,0,3,0,1200,id=>ids.add(id),{s});
 assert.ok(ids.size>30&&ids.size<1024);
 assert.equal(t.air.length,10);assert.equal(t.earthView.models.size,0);
 assert.equal(t.airport.runwayStatus('35C').occupied,true);
});
test('heavy trailing chord protects a cell, and no aircraft IDs overlap',()=>{
 const cloud=[],ids=new Set();
 for(const [id,kind] of ['regional','heavy','jet','transfer','cargo'].entries()){
  visitHull15({id:id+1501,kind,heading:0,gear:1,e:0,n:0,h:0},false,(key,e,n,u,ve,vn,vu,r)=>{
    if(kind==='heavy')cloud.push([e,n,u,r]);
    assert.ok(!ids.has(key));ids.add(key);
  });
 }
 const gap=Math.min(...cloud.map(([x,y,z,r])=>Math.hypot(x-9.2415,y+7,z+.9216)-r));
 assert.ok(gap<.71,'heavy inner chord gap '+gap);
});
test('roll sweep compares the same fraction of eight seconds on both paths',()=>{
 let last=0;
 const mock={sweep:()=>null, trafficSweep:(p,q,r,a,b)=>{
  assert.ok(Math.abs(a-last)<1e-8);
  assert.ok(Math.abs(p[1]-140*a)<1e-7 && Math.abs(q[1]-140*b)<1e-7);
  assert.ok(b<=8);last=b;
 }};
 rollThreat(mock,[0,0,3],[0,140,0],[0,0,0],{mass:47000,throttle:.6});
 assert.equal(last,8);
});
test('outer base traffic stays in range with the host far from 17C',()=>{
 const t=new Traffic15(),g=new DfwGuard({homes:0,share:0},{traffic:t.airportTracks});
 const far=t.airportStep(0,{siteE:0,siteN:0,siteU:3}).find(a=>a.id===1503);
 assert.ok(Math.hypot(far.e,far.n)>14000&&far.agl>420);
 assert.ok(g.near({siteE:far.e,siteN:far.n,siteU:far.h,alt:far.agl,tas:80}));
});
