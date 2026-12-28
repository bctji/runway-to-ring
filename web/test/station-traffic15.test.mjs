import test from 'node:test';
import assert from 'node:assert/strict';
import { StationTraffic15 } from '../src/station-traffic15.js';
import { Traffic15 } from '../src/traffic15.js';
import { makeAirspace } from '../src/airspace.js';
import { DECK_S } from '../src/ring-land.js';
const pad2={sectorS:0,c:0,height:2.94,onDeck:1};
const pad3={...pad2,sectorS:400};
const clock=1125;
function start(){
  const q=new StationTraffic15();
  q.sample(clock,pad2);return q;
}
test('half-hour of operations while the pilot is away · both operators cycle and never share a low approach',()=>{
 const q=start();let last=q.last,min=Infinity;
 for(let k=1;k<=90000;k++){
  const a=q.sample(clock+k*.02,pad2);
  const [x,y]=a;
  min=Math.min(min,Math.hypot(x.s-y.s,x.c-y.c,x.h-y.h));
  let moving=0;
  for(let i=0;i<2;i++){
   const p=a[i],r=last[i];
   const hop=Math.hypot(p.s-r.s,p.c-r.c,p.h-r.h);
   assert.ok(hop<1.6&&p.h>=2.89);
   if(p.h<90&&hop>.001)moving++;
   if(p.work>0){assert.equal(p.thrust,0);assert.equal(p.gear,1);}
  }
  assert.ok(moving<=1);last=a;
 }
 assert.ok(min>200);
 for(const id of [31,8]){
  const events=q.events.filter(e=>e.id===id);
  assert.ok(events.filter(e=>e.type==='supported').length>=3);
  assert.ok(events.filter(e=>e.type==='lift').length>=3);
  assert.equal(events.some(e=>e.type==='go-around'),false);
 }
});
test('late block, sustained hold, positive readmission, one successful landing',()=>{
 const q=start();
 const before=q.sample(clock+56,pad2)[0];
 const abort=q.sample(clock+56.02,pad3)[0];
 assert.equal(abort.phase,'go-around');
 assert.ok(Math.hypot(before.s-abort.s,before.h-abort.h)<1);
 const fixed=q.sample(clock+128,pad3)[0];
 assert.equal(fixed.phase,'holding');assert.equal(fixed.speed,0);
 assert.equal(q.events.some(e=>e.id===31&&e.type==='supported'),false);
 const resume=q.sample(clock+128.02,pad2)[0];
 assert.ok(resume.grant>abort.grant);
 assert.equal(resume.phase,'inbound');
 const landed=q.sample(clock+209,pad2)[0];
 assert.equal(landed.phase,'parked');
 assert.equal(q.events.filter(e=>e.id===31&&e.type==='supported').length,1);
});
test('known obstruction blocks before approach, loss of power still occupies space',()=>{
 const q=new StationTraffic15();
 assert.equal(q.sample(clock,pad3,{crashed:1})[0].phase,'holding');
 const atlas=q.sample(clock+11,{...pad2,sectorS:-400})[1];
 assert.equal(atlas.phase,'departure held');assert.equal(atlas.thrust,0);
 assert.equal(q.sample(clock+15,pad2)[1].phase,'climb');
});
test('looking away or inspecting a preview makes no change to traffic',()=>{
 const a=start(),b=start();
 for(let k=0;k<=900;k++){
   const t=clock+.2*k;
   a.preview(t+9,pad3)[0].h=-1000;
   if(k%5===0)a.sample(t,pad2);
   b.sample(t,pad2);
 }
 assert.deepEqual(a.last,b.last);assert.deepEqual(a.events,b.events);
});
test('the native and fallback city sweeps see the parked visitor at its live position',()=>{
 for(const plain of [true,false]){
  const t=new Traffic15(),w=makeAirspace({landscape:false,sites:[],plain,traffic:t.stationTracks});
  const core={deck:{...pad2,sectorS:-400,height:3.5},s:{t:clock,ringRange:4997,qw:1,qx:0,qy:0,qz:0,
   ringRefE:1,ringRefN:0,ringRefU:0,ringAxE:0,ringAxN:1,ringAxU:0}};
  const a=(DECK_S-400)/5000,r=4996.5;
  assert.equal(w.contact(core,[r*Math.sin(a),0,r*Math.cos(a)],null)?.object,'spacecraft');
 }
});
test('both undisturbed circuits clear the static open Ring with an 18 m sweep',()=>{
 const q=start(),world=makeAirspace({traffic:null}),before=new Map();
 for(let i=0;i<=960;i++)for(const a of q.sample(clock+i*.5,pad2)){
  const u=a.s/5000,r=5000-a.h,p=[r*Math.sin(u),a.c,r*Math.cos(u)];
  const hit=world.cellSweep(before.get(a.id)??p,p,18);
  assert.equal(hit,null,JSON.stringify({id:a.id,phase:a.phase,t:i*.5,hit}));
  before.set(a.id,p);
 }
});
