import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {REST,poseAll,SKELETON} from '../src/craft-shape.js';
import {buildCraft} from '../src/craft-parts.js';
import {moved} from '../src/craft-mesh.js';
import {SCENE} from '../src/scenes-cards.js';
import {vessel,start} from './city-guard-flight.mjs';
import {OpenSolids} from '../src/ground-solid.js';
import {PLACE,USE,WalkCore} from '../src/walk-core.js';
import {LandTeller,withDeck} from '../src/walk-land.js';
import {withLine26} from '../src/line26-plan.js';
import {withVisit} from '../src/visit-walk.js';
import {path26} from '../src/path26.js';
import {doorSolids26,withClearance26} from '../src/clearance26.js';

const file=resolve(process.env.ORBIT_CORE??fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url)));
const open={...REST,gear:1,jet:1};
const parked={craft:1,craftS:2618,craftC:0,craftTurn:0,open:1};
const equipment=()=>[0,1,2].map(()=>({state:3,pos:1,locked:true,door:1,inner:0,doorLost:false}));
const {sin,cos,abs,hypot}=Math;
const spot=(o,x,z)=>[o.craftS+x*cos(o.craftTurn)-z*sin(o.craftTurn),
  o.craftC+x*sin(o.craftTurn)+z*cos(o.craftTurn)];

test('each deployed door has a narrow individual contact, clear of the centre and ladder',()=>{
  const doors=doorSolids26(parked,open);
  assert.deepEqual(doors.map(b=>b.leaf).sort(),['jetLowL','jetLowR','legDoorL','legDoorR',
    'noseDoorL','noseDoorR','postL','postR']);
  for(const q of doors){
    assert.ok(q.h0<1.8&&q.h0>1.15&&q.h1>1.8);
    assert.ok(q.w<.225&&q.l<3.09);
    assert.ok(abs(q.c)-q.w/2>.3);
  }
  const half=doorSolids26(parked,{...open,gear:.14,jet:.53});
  assert.ok(half.length>doors.length&&half.length<=40);
  assert.ok(half.every(q=>q.w<.63));
});

test('bounds enclose the posed front, backing, bevels and rim on every craft mesh tier',()=>{
  // Reconstruct each actual graphic vertex independently of the contact
  // sampler. A synthetic level stand isolates the geometry from pitch and
  // strut settling, tested separately on both actual parked orientations.
  const states=[open,{...open,legs:equipment().map(leg=>({...leg,inner:1}))},
    {...open,gear:.12,jet:.45},{...open,gear:.035,jet:.04},{...open,gear:.22,jet:.88}];
  for(const tier of [0,1,2]){
    const mesh=buildCraft(tier,true).craft;
    const points=[];
    for(const [index,bone] of mesh.bone.entries()){
      const leaf=SKELETON[bone];
      if(/^(noseDoor|innerDoor|legDoor|post|jetLow)[LR]$/.test(leaf))
        points.push({bone,leaf,p:mesh.at(index)});
    }
    assert.ok(points.length>300);
    for(const state of states)for(const angle of [0,Math.PI,-.31]){
      const o={...parked,craftTurn:angle};
      const parts=doorSolids26(o,state),bones=poseAll(state),co=cos(angle),sn=sin(angle);
      for(const {p,bone,leaf} of points){
        if(abs(bones[bone][6])<1e-7)continue;
        const [x,y,z]=moved(bones[bone],p);
        const tangent=x*co-z*sn,c=x*sn+z*co;
        const h=5000-hypot(4997-y,tangent),s=5000*Math.atan2(tangent,4997-y);
        const covered=parts.some(q=>{
          if(leaf!==q.leaf||h<q.h0||h>q.h1)return false;
          const a=s+o.craftS-q.s,b=c+o.craftC-q.c;
          return abs(a*co+b*sn)<=q.l/2&&abs(b*co-a*sn)<=q.w/2;
        });
        if(!covered)assert.fail(JSON.stringify({tier,angle,leaf,x,y,z,s,c,h,gear:state.gear,jet:state.jet}));
      }
    }
  }
});

test('no phantom leaves from a lost door, shut doors, a missing airframe or a bare landscape',()=>{
  assert.equal(doorSolids26(parked,{...REST,gear:0}).length,0);
  assert.deepEqual(doorSolids26({...parked,craft:0},open),[]);
  assert.deepEqual(doorSolids26({...parked,open:0},open),[]);
  assert.deepEqual(doorSolids26(parked,{...open,wreck:{}}),[]);
  assert.equal(withClearance26(null),null);
  const legs=equipment();
  legs[0].doorLost=true;legs[1].doorLost=true;legs[1].state=5;
  assert.deepEqual(doorSolids26(parked,{...REST,legs}).map(q=>q.leaf),['legDoorR']);
  // Gear sensor validity does not make a physical door disappear.
  legs[2].valid=false;
  assert.deepEqual(doorSolids26(parked,{...REST,legs}).map(q=>q.leaf),['legDoorR']);
  legs[2].doorLost=true;
  assert.deepEqual(doorSolids26(parked,{...REST,legs}),[]);
});

test('stationary poses reuse the register, replay stays visual, an actual changed leaf invalidates once',()=>{
  const walk={o:{...parked}},craft={state:{...open,legs:equipment()}};
  const stage={},ctx={walk:{v:{stage}}};
  const plan=withClearance26({solids:()=>[{kind:'fence'}]},walk,craft,ctx);
  let count=0;
  const land={invalidate18(){count++;}};
  const here=()=>plan.solids(2580,2645);
  const original=here();
  assert.equal(original.length,9);
  assert.equal(plan.solids(0,15).length,1);
  for(let i=0;i<1000;i++)assert.equal(plan.sync26(land),false);
  assert.equal(count,0);assert.equal(original[1],here()[1]);
  stage.arrival={savedPose:craft.state};
  craft.state={...REST,gear:0,jet:0};
  assert.equal(plan.sync26(land),false);assert.equal(original[1],here()[1]);
  craft.state=stage.arrival.savedPose;
  stage.arrival.savedPose=null;
  craft.state.legs[0].doorLost=true;
  assert.equal(plan.sync26(land),true);assert.equal(count,1);
  assert.equal(here().length,7);
  assert.equal(plan.sync26(land),false);assert.equal(count,1);
  walk.o.craft=0;
  plan.sync26(land);assert.equal(here().length,1);assert.equal(count,2);
});

for(const [label,scenario,plain] of [['parked',SCENE.deck,true],['returned',SCENE.approach,false]]){
  test(label+' ship excludes hanging leaves but admits the marked walk, wing inspection and ladder',async()=>{
    const path=plain?resolve(dirname(file),'orbit_core_plain.js'):file;
    const core=await vessel(path);
    start(core,scenario);
    core.step(scenario===SCENE.deck?65:3600);
    const wc=new WalkCore(core.m);wc.reset(PLACE.craft);
    const o=wc.o;
    assert.equal(o.craft,1);assert.equal(Math.sign(cos(o.craftTurn)),plain?1:-1);
    const base=withLine26(withVisit(withDeck(new OpenSolids())));
    const craft={state:{...open,legs:equipment()}};
    const p=withClearance26(base,wc,craft,{core}),land=new LandTeller(wc,p);
    land.round(o.craftS,o.craftC,Infinity);
    const contacts=[[7.854,.475],[-3.801,3.941],[7.295,.531],[-5.927,4.81]];
    for(const [x,z] of contacts)for(const side of [-1,1])
      assert.equal(wc.put(...spot(o,x,z*side)),false,label+' leaf at '+[x,z*side]);
    assert.ok(wc.put(...spot(o,-9.63,-7.49)));
    assert.ok(wc.put(...spot(o,8.12,0)),'the gap between the nose leaves is open');
    // A removed leaf ceases to hold a native tile without a new walk.
    craft.state.legs[0].doorLost=true;
    assert.ok(p.sync26(land));land.round(o.craftS,o.craftC,Infinity);
    assert.ok(wc.put(...spot(o,7.854,-.475)));
    craft.state.legs[0].doorLost=false;
    assert.ok(p.sync26(land));land.round(o.craftS,o.craftC,Infinity);
    assert.equal(wc.put(...spot(o,7.854,-.475)),false);
    const route=path26('gateway',o).slice().reverse();
    const first=route.shift();
    land.round(first.s,first.c,Infinity);assert.ok(wc.put(first.s,first.c));
    for(const b of route){
      for(let i=0;i<300&&hypot(b.s-o.s,b.c-o.c)>.16;i++){
        land.round(o.s,o.c);
        wc.controls({heading:Math.atan2(b.c-o.c,b.s-o.s),pitch:0,fwd:1,right:0});
        wc.step(5);
      }
      assert.ok(hypot(b.s-o.s,b.c-o.c)<.17,label+' blocked at '+JSON.stringify(b));
    }
    assert.equal(land.left,0);assert.equal(o.use,USE.board);
    wc.controls({heading:o.heading,pitch:0,fwd:0,right:0,use:true});wc.step(1);
    assert.ok(o.aboard);
  });
}
