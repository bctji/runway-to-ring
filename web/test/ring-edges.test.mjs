// Physical contacts are independent from the permission to steer. MIT.
import assert from 'node:assert/strict';
import test from 'node:test';
import {makeAirspace} from '../src/airspace.js';
import {CityGuard} from '../src/city-guard.js';
import {wallVolumes,houseVolumes,civicVolumes} from '../src/ring-edges.js';
import {wallCells,STYLE,WALL_FOOT} from '../src/ring-wall-plan.js';
import {treesIn,CELLS,STRIDE} from '../src/ring-wood.js';
import {land,DECK_S,RF,ROUND} from '../src/ring-land.js';
import {DT,AUTO,SAS} from '../src/core.js';

const pos=(s,c,h)=>[(RF-h)*Math.sin(s/RF),c,(RF-h)*Math.cos(s/RF)];
const makeProbe=(s,c,h,on=0)=>({
 s:{t:6,auto:AUTO.off,sas:SAS.deck,ringRange:RF-h,qw:1,qx:0,qy:0,qz:0,ringRefE:1,ringRefN:0,ringRefU:0,
    ringAxE:0,ringAxN:1,ringAxU:0,gear:0},
 deck:{sectorS:s-DECK_S,c,height:h,along:0,across:0,vertical:0,heading:0,apparentG:1},
 guard:{on,flying:0},ringAir:{open:1}
});

test('registration matches every projected wall, upper setback and gate on both sides, including spoke zero',()=>{
 const world=makeAirspace(),cells=wallCells();let count=0;
 // Construct each check directly from the visible patch, independently of the flight index.
 for(const sign of [-1,1])for(const [i,p] of cells[sign].entries()){
   if(p.depth<=0)continue;
   for(const part of [p,p.crown].filter(Boolean)){
     const u=(p.s0+p.s1)/2,low=part!==p?p.top:p.style===STYLE.gate?0:WALL_FOOT;
     const h=(low+part.top)/2;
     const face=sign*(p.plane-part.depth);
     const x=world.sweep(pos(u,face-sign*3,h),pos(u,face+sign*2,h),0);
     assert.equal(x?.id,'rim-'+sign+'-'+i+(part===p?'':'-crown'));
     assert(Math.abs(x.fraction-.6)<.001);count++;
   }
 }
 assert.equal(count,1091);
 assert.equal([...wallVolumes()].length,count);
 assert.equal([...houseVolumes(land())].filter(x=>x.kind==='house').length,land().houses.length);
 assert.equal([...civicVolumes(land())].length,143);
 assert.equal(world.loaded.size,CELLS);
 assert.equal(world.trees,136063);
});
for(const plain of [false,true]){
 const mode=plain?'JS':'WASM';
 test(mode+' / real wall lip catches the wing but leaves the space below open',()=>{
  const w=makeAirspace({plain});
  assert.equal(w.native,!plain);
  for(const sign of [-1,1]){
    const city=new CityGuard();city.world=w;
    const c=makeProbe(0,sign*440,140,0);
    assert.equal(city.observe(c),null);
    c.deck.c=sign*444.5;c.s.t+=DT;
    const struck=city.observe(c);
    assert.equal(struck?.object,'wall projection');
    assert(struck.part>=27,'the wing hit even though the fuselage was clear');
    assert.equal(struck.kind,'sweep');assert.equal(city.takes,0);
    const p=pos(0,sign*444.5,140);
    assert.equal(w.sweep(p,p,0),null,'centre stays out of the structure');
    const a=pos(0,sign*451,39),b=pos(0,sign*460,39);
    assert.equal(w.sweep(a,b,1),null,'the space above the terraces and below the hanging block stays open');
    assert.equal(w.sweep(pos(0,sign*450,120),pos(0,sign*458,120),0)?.object,'wall projection');
    const control=makeProbe(0,sign*375,140,1);control.deck.across=sign*19;
    const threat=w.threat(control.deck,{}, {},true,control);
    assert.equal(threat?.b.kind,'wall projection');
    assert(threat.seconds>2&&threat.seconds<4);
    w.reset();
    control.deck.across=-sign*19;
    assert.equal(w.threat(control.deck,{}, {},true,control),null);
    w.reset();
  }
 });
 test(mode+' / previously excluded low blossom and water structures are physical, even without guard permission',()=>{
   const w=makeAirspace({plain}),D=treesIn(0).data;
   const j=46*STRIDE;assert.equal(D[j+4],5);assert(D[j+3]<4);
   const points=[['tree',D[j],D[j+1],D[j+2]+D[j+3]+1.3],
     ['bridge',0,1,4.46],['spillway',64,439.75,17.66],['pier',6199.2643903,-174.5,1.81]];
   const city=new CityGuard();city.world=w;
   for(const [kind,s,c,h] of points){
     city.reset();
     const q=makeProbe(s,c,h);
     assert.equal(city.observe(q)?.object,kind);
     assert.equal(city.takes,0);
   }
   assert.equal(w.loaded.size<CELLS/2,true);
   const b=land().houses[0];
   // Align the ship's down vector with the local radial direction. A tilted
   // fixture would put the tail several metres higher and into the roof.
   const level=makeProbe(b.s,b.c,4);
   level.s.qw=Math.cos(b.s/(2*RF));level.s.qy=Math.sin(b.s/(2*RF));
   assert.equal(w.contact(level,pos(b.s,b.c,4),null)?.object,'house');
   assert.equal(w.sweep(pos(b.s,b.c,b.h+b.ridge+4),pos(b.s,b.c,b.h),0)?.object,'roof');
   const tree=pos(D[j],D[j+1],D[j+2]+D[j+3]+22);
   assert.equal(w.contact(makeProbe(D[j],D[j+1],32),tree,null),null);
 });
 test(mode+' / direct deck lever predicts vertical contact, dead band and retreat stay free',()=>{
   const site={s:DECK_S,c:0,l:15,w:20,bottom:71,h:72,kind:'gantry',id:'gantry',zone:'test',proxy:true};
   const w=makeAirspace({sites:[site],landscape:false,plain});
   const q=makeProbe(DECK_S,0,37,1),d={...q.deck,setAlong:0,setAcross:0};
   const ask=(h,t=.5)=>{w.reset();return w.threat({...d,height:h},{},{throttle:t},true,q)};
   assert.equal(ask(37,.55),null);assert.equal(ask(37,0),null);
   assert.equal(ask(37,1)?.path,'deck');assert.equal(ask(106,0)?.path,'deck');
   assert.equal(ask(106,1),null);
   assert.equal(w.threat({...d,height:50,vertical:-3},{},{throttle:0},true,q),null);
 });
}
