import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {dirname,join,resolve} from 'node:path';
import * as T from 'three';
import {Core,DT,RING} from '../src/core.js';
import {OpenPlace} from '../src/ground-plan.js';
import {OpenSolids} from '../src/ground-solid.js';
import {plant} from '../src/ring-land-paint.js';
import {openLight} from '../src/ring-light.js';
import {WALK,WalkCore,PLACE,USE,WHERE} from '../src/walk-core.js';
import {LandTeller,withDeck} from '../src/walk-land.js';
import {withVisit,visit,ladder} from '../src/visit-walk.js';
import {PAD} from '../src/visit-plan.js';
import {padCrew,SIZE} from '../src/ring-deck-crew.js';
import {halfSpan,lowY} from '../src/craft-shape.js';
import {District24,site24} from '../src/district24.js';
import {court24Anchors,polar24,curbRamps24,turn24,court24Surface} from '../src/court24-plan.js';
import {stations24} from '../src/house24-plan.js';
import {stationsRiviera24} from '../src/riviera24-plan.js';
import {toFloor26,leaving26,arrival26,place26} from '../src/threshold26.js';
import {Line26} from '../src/line26.js';
import {STOPS26,withLine26,GUIDE26} from '../src/line26-plan.js';
import {path26,pathLength26,pathFix26,atPad26} from '../src/path26.js';
import {PathArt26} from '../src/path26-art.js';

const {abs,hypot,cos,sin,PI}=Math;
const near=(a,b,e=.0001)=>assert.ok(abs(a-b)<e,`${a} should be within ${e} of ${b}`);
const dist=(a,b)=>hypot(a.s-b.s,a.c-b.c);
const parked={craft:1,craftS:PAD+.07,craftC:0,craftTurn:PI,open:1,where:WHERE.floor,aboard:0};
const loops=Object.keys(STOPS26);
const place=new OpenPlace(plant());
const plan=withLine26(withVisit(withDeck(new OpenSolids(place))));
const xz=p=>[p.x,p.z];
const lot=[xz(site24(stations24.foyer)),xz(site24(stations24.porch)),
  [court24Anchors.porch[0],court24Anchors.porch[2]],polar24(curbRamps24[0],turn24.r),
  [turn24.x,turn24.z],[-54.56,turn24.z]];
const lobby=[xz(stationsRiviera24.lobby),[-1.4,-20.66]];

function samples(path,step=.1){
  const points=[path[0]];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],n=Math.ceil(dist(a,b)/step);
    for(let j=1;j<=n;j++)points.push({s:a.s+(b.s-a.s)*j/n,c:a.c+(b.c-a.c)*j/n});
  }
  return points;
}
test('Surveyed walks reach their platform toes on dry, level terrain and clear the actual tree register',()=>{
  for(const id of loops){
    const stop=STOPS26[id],path=path26(id,parked);
    assert.deepEqual(path.at(-3),stop.approach);
    assert.deepEqual(path.at(-2),stop.toe);
    assert.deepEqual(path.at(-1),stop.board);
    near(pathLength26(path),{homestead:47.860,riviera:18.274,gateway:81.055}[id],.003);
    const trees=place.treesNear(stop.s,stop.c,88);
    for(const p of samples(path)){
      assert.ok(plan.wetAt(p.s,p.c)<-.45);
      near(plan.groundAt(p.s,p.c),0);
      for(const tree of trees)assert.ok(dist(p,tree)>1.2+.36*tree.h,`${id} passes tree ${tree.id}`);
    }
    const into=pathFix26(id,{...parked,...stop.board},true);
    near(into.heading,-stop.face*PI/2);
    near(into.remaining,4.25);
  }
  const start=path26('homestead')[0];
  near(pathFix26('homestead',start).heading,-PI/2);
  near(pathFix26('riviera',path26('riviera')[0]).heading,0);
  assert.equal(pathFix26('gateway',{s:NaN,c:0}),null);
  assert.equal(path26('missing'),null);
});

test('Gateway uses the occupied craft, clears its wheels, service staff and parked vehicles and crosses the real wing',()=>{
  for(const craftTurn of [0,PI]){
    const o={...parked,craftTurn},path=path26('gateway',o);
    near(dist(path[0],ladder(o)),0);
    const wing=path[3],x=(wing.s-o.craftS)*cos(craftTurn),z=(wing.c-o.craftC)*cos(craftTurn);
    assert.ok(halfSpan(x)>abs(z)+WALK.radius);
    assert.ok(3+lowY(x,z)>WALK.tall+.15);
    const crew=[0,100].map(g=>padCrew(1,g,{s:o.craftS-PAD,c:o.craftC,heading:craftTurn}));
    for(const p of samples(path,.05)){
      const dx=p.s-o.craftS,dc=p.c-o.craftC;
      for(const [x,y] of [[10,0],[-3,3.5],[-3,-3.5]])
        assert.ok(hypot(dx-x*cos(craftTurn),dc-y*cos(craftTurn))>WALK.radius+WALK.leg+.05);
      for(const {trucks,people} of crew){
        for(const k of trucks){
          const [off,l,w]=SIZE[k.type],s=p.s-PAD-k.s,c=p.c-k.c;
          const a=s*cos(k.turn)+c*sin(k.turn)-off,b=-s*sin(k.turn)+c*cos(k.turn);
          assert.ok(abs(a)>l/2+.65||abs(b)>w+.65,k.type);
        }
        for(const k of people)assert.ok(hypot(p.s-PAD-k.s,p.c-k.c)>WALK.radius+.42,k.what);
      }
    }
  }
  for(const bad of [null,{craft:0},{...parked,craftTurn:NaN},{...parked,craftS:PAD+400}]){
    assert.equal(atPad26(bad),false);
    assert.ok(path26('gateway',bad).every(p=>p.c>44.5));
  }
});

test('Local and Ring passes share one walk mesh with the same light, sightline and metre scale',()=>{
  for(const tier of [0,2]){
    const light=openLight(),art=new PathArt26(tier,light),parent=new T.Group(),root=new T.Group();
    root.add(art.group);
    const disposed=new Set();
    const audit=geo=>geo.addEventListener('dispose',()=>disposed.add(geo));
    for(const r of art.routes)audit(r.mesh.geometry);
    const gate=art.routes[2],hold=gate.mesh.geometry;
    art.refresh(gate.centre,0,parked);
    assert.notEqual(gate.mesh.geometry,hold);assert.ok(disposed.has(hold));audit(gate.mesh.geometry);
    const ship=gate.mesh.geometry;
    root.updateMatrixWorld(true);
    for(const r of art.routes){
      const mesh=r.mesh,g=mesh.geometry,attrs=g.attributes;
      assert.equal(mesh.material.uniforms.uSun,light.uSun);
      assert.equal(mesh.material.uniforms.uEye,light.uEye);
      assert.ok(g.index.count<3000);
      for(const attr of Object.values(attrs))assert.ok(attr.array.every(Number.isFinite));
      for(let j=0;j<attrs.position.count;j++){
        const from=new T.Vector3().fromBufferAttribute(attrs.position,j).applyMatrix4(mesh.matrixWorld);
        const to=new T.Vector3().fromBufferAttribute(attrs.ring26,j);
        assert.ok(from.distanceTo(to)<.0005);
        if(j%6===2&&j>=attrs.position.count-6)near(RING.floor-hypot(to.x,to.z),.035,.0005);
      }
      // No fold in a sharp 90-degree turn and no inverted curb panels.
      for(let j=0;j<g.index.count;j+=3){
        const [a,b,c]=[j,j+1,j+2].map(k=>new T.Vector3().fromBufferAttribute(attrs.position,g.index.array[k]));
        const n=b.sub(a).cross(c.sub(a));
        assert.ok(n.length()>1e-7&&n.normalize().y>-.02,`${r.id} triangle ${j/3}`);
      }
      art.refresh(r.centre,0,parked);assert.ok(mesh.visible);
      const edge=r.centre.clone().add(new T.Vector3(2240,0,0));
      art.refresh(edge,0,parked);assert.ok(mesh.visible);
      art.refresh(new T.Vector3(),0,parked);assert.ok(!mesh.visible);
      art.refresh(edge,0,parked);assert.ok(!mesh.visible);
      if(r.id==='gateway')continue;
      assert.equal(art.borrow(r.id,parent),mesh);assert.equal(parent.children.length,1);
      assert.ok(mesh.matrix.equals(new T.Matrix4()));
      art.refresh(new T.Vector3(),0,parked);assert.ok(mesh.visible);
    }
    assert.equal(gate.mesh.geometry,ship);
    art.returnVisit();assert.equal(art.group.children.length,3);assert.equal(parent.children.length,0);
    art.refresh(gate.centre,1,{...parked,aboard:1});
    assert.ok(disposed.has(ship));audit(gate.mesh.geometry);
    const closed=gate.mesh.geometry.attributes.ring26;
    for(let i=0;i<closed.count;i++)assert.ok(closed.getY(i)>44.5);
    art.borrow('homestead',parent);art.dispose();
    assert.equal(parent.children.length+root.children.length,0);
    assert.equal(disposed.size,5);
  }
});

function walkLocal(area,list,dt,run=false){
  const speed=run?4:1.85;
  for(const [x,z] of list){
    let n=0;
    while(hypot(x-area.p.x,z-area.p.z)>.00005){
      assert.ok(++n<3000,'Blocked on the local path to '+[x,z]);
      const {x:u,z:v,yaw}=area.p;
      const cmd={forward:Math.min(1,hypot(x-u,z-v)/dt/speed),right:0,snap:Math.atan2(x-u,v-z)-yaw,run};
      area.step(dt,cmd);
      assert.ok(area.speed>.0001,'Stuck at '+JSON.stringify(area.p));
      if(area.home&&area.p.z>lot[2][1]+.01)
        assert.ok(['asphalt','concrete'].includes(court24Surface(area.p.x,area.p.z)));
    }
  }
}
function openDoor(a){
  assert.ok(a.command('front'));
  for(let i=0;i<42;i++)a.step(DT);
  assert.equal(a.s.house.travel.front,1);
}
test('Foyer and lobby through their actual doors and back at different input cadences',()=>{
  for(const dt of [DT,.05,.12])for(const run of [false,true])for(const pts of [lot,lobby]){
    const area=new District24();
    assert.ok(area.goto(pts===lot?'foyer':'lobby'));
    if(area.home)openDoor(area);
    walkLocal(area,pts,dt,run);
    assert.ok(leaving26(area,{forward:1,right:0}));
    const id=area.s.location,floor=toFloor26(id,area.p);
    near(dist(floor,path26(id)[0]),.01);
    near(floor.heading,area.home?-PI/2:0);
    walkLocal(area,pts.slice().reverse(),dt,run);
    assert.ok(hypot(area.p.x-pts[0][0],area.p.z-pts[0][1])<.0001);
  }
});

// Exercise six legs without resetting the walker or the craft. The test
// driver steers using public directions; only doors and genuine transfers
// may change coordinate frames. No renderer, storage or wall clock.
const supplied=process.env.ORBIT_CORE?resolve(process.env.ORBIT_CORE):
  fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url));
const require=createRequire(import.meta.url);
for(const [name,path] of [['wasm',supplied],['portable',join(dirname(supplied),'orbit_core_plain.js')]]){
  test(name+' · Pad 2 → Brookhaven foyer → Riviera lobby → walk beneath the wing and reboard',async t=>{
    const core=new Core(await require(path)());
    core.reset();core.m._oc_world(1);core.m._oc_scene(6);core.read();core.step(3600);
    const wc=new WalkCore(core.m),land=new LandTeller(wc,plan),line=new Line26(),area=new District24();
    const o=wc.reset(PLACE.craft),v={on:true,core:wc,land,look:{heading:o.heading,pitch:o.pitch},warp:1};
    const ship=[o.craftS,o.craftC,o.craftTurn],start=core.s.t;
    let localTicks=0;
    assert.equal(o.use,USE.board);
    land.round(o.s,o.c,Infinity);
    function step(cmd,n){
      land.round(o.s,o.c);
      v.look.heading=cmd.heading;
      line.controls(v,cmd);visit.controls(wc,land,cmd);
      wc.controls(cmd);visit.step(wc,land,n);
      core.step(n);line.step(v,n);
      assert.ok(!o.wading&&o.breath>.85&&o.where===WHERE.floor&&o.ground);
      assert.equal(land.left,0);
      assert.deepEqual([o.craftS,o.craftC,o.craftTurn],ship);
      near(core.s.t-start,o.t+localTicks*DT,.0001);
    }
    function follow(id,toLine){
      let under=false;
      const begin=o.t;
      for(let i=0;i<4000;i++){
        const f=pathFix26(id,o,toLine);
        assert.ok(Number.isFinite(f.heading+f.remaining));
        step({fwd:Math.min(1,2*f.remaining),right:0,heading:f.heading,pitch:0},i%3+2);
        if(id==='gateway'&&dist(o,path26(id,o)[3])<.85)under=true;
        if(toLine){
          if(!line.canBoard(v)||dist(o,STOPS26[id])>.14)continue;
          near(o.h,GUIDE26.platform);
        }else if(id==='gateway'){
          if(o.use!==USE.board||dist(o,ladder(o))>.15)continue;
        }else{
          const arrival=arrival26(o,v.look);
          if(!arrival)continue;
          assert.equal(arrival.id,id);assert.ok(area.arrive26(arrival));
        }
        if(id==='gateway')assert.ok(under,'Reached the deck entrance without visiting the real wing');
        t.diagnostic(id+' '+(toLine?'to cabin':'from cabin')+' '+(o.t-begin).toFixed(2)+' s');
        return;
      }
      assert.fail('Could not follow '+id+' from '+[o.s,o.c]);
    }
    function ride(id){
      assert.ok(line.start(v,id).ok,'Cannot board for '+id);
      for(let i=0;line.active&&i<400;i++)
        step({fwd:0,right:0,heading:v.look.heading,pitch:0},25);
      assert.ok(!line.active&&dist(o,STOPS26[id])<.25);
    }
    function local(id,pts){
      const before=area.s.time;
      walkLocal(area,pts.slice(1,-1).reverse(),DT);
      if(area.home)openDoor(area);
      walkLocal(area,pts,DT);
      assert.ok(leaving26(area,{forward:1,right:0}));
      const ticks=Math.round((area.s.time-before)/DT);
      localTicks+=ticks;core.step(ticks);
      assert.ok(place26(v,toFloor26(id,area.p)));
    }
    follow('gateway',true);
    for(const [id,points] of [['homestead',lot],['riviera',lobby]]){
      ride(id);follow(id,false);local(id,points);follow(id,true);
    }
    ride('gateway');follow('gateway',false);
    assert.ok(area.s.house.doors.front);
    assert.equal(o.use,USE.board);
    step({fwd:0,right:0,heading:0,pitch:0,use:true},1);
    assert.ok(o.aboard&&!core.s.crashed);
    assert.ok(land.told>0);
  });
}
