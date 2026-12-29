import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {RING} from '../src/core.js';
import {CIRCUIT} from '../src/districts.js';
import {STOPS26,stops26,GUIDE26,lineBoxes26,walkSolids26,journey26,ride26} from '../src/line26-plan.js';
import {Line26} from '../src/line26.js';
import {LineScene26} from '../src/line26-scene.js';
import {lineFrame26} from '../src/line26-art.js';
import {openLight} from '../src/ring-light.js';
import {OpenRing} from '../src/ring-open.js';
import {frame24} from '../src/district24-horizon.js';
import {makeAirspace} from '../src/airspace.js';
import {padCrew,SIZE} from '../src/ring-deck-crew.js';
import {PAD} from '../src/visit-plan.js';
import {LINE,rideEye} from '../src/transit-plan.js';

const close=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' versus '+b);
const point=(s,c,h)=>[(RING.floor-h)*Math.sin(s/RING.floor),c,(RING.floor-h)*Math.cos(s/RING.floor)];
const V=(...p)=>new T.Vector3(...p);
const distance=(a,b)=>V(...a).distanceTo(V(...b));
const {homestead:H,riviera:V2,gateway:G}=STOPS26;

test('real airspace clears each lift, cross guide and both circumferential car envelopes',()=>{
  const world=makeAirspace({traffic:null});
  for(const {s,c} of stops26){
    for(let x=-4;x<=4;x++)for(let z=-2.5;z<=2.5;z+=.5)
      assert.equal(world.sweep(point(s+x,c+z,0),point(s+x,c+z,66.08),.51),null);
    for(const y of [GUIDE26.deck,GUIDE26.returnDeck])
      assert.equal(world.sweep(point(s,c,y+1.58),point(s,411,y+1.58),4.5),null);
  }
  for(const y of [GUIDE26.deck,GUIDE26.returnDeck])for(let i=0;i<2048;i++){
    const a=i*CIRCUIT/2048,b=(i+1)*CIRCUIT/2048;
    assert.equal(world.sweep(point(a,411,y+1.58),point(b,411,y+1.58),4.5),null);
  }
});

test('the same rails are tangible from flight while the deck underneath stays open',()=>{
  assert.equal(new Set(lineBoxes26.map(b=>b.id)).size,lineBoxes26.length);
  for(const b of lineBoxes26)assert.ok(b.h>b.bottom&&b.l>0&&b.w>0);
  for(const plain of [false,true]){
    const world=makeAirspace({sites:lineBoxes26,landscape:false,plain});
    assert.equal(world.native,!plain);
    for(const {s,c} of stops26){
      assert.equal(world.sweep(point(s,c,12),point(s,c,48),.05).object,'lift');
      assert.equal(world.sweep(point(s,c+30,44),point(s,c+30,75),.2).object,'transfer');
      assert.equal(world.sweep(point(s,c+30,5),point(s,c+30,48),1),null);
    }
    for(let i=0;i<=512;i++){
      const s=i*CIRCUIT/512;
      for(const y of [GUIDE26.deck,GUIDE26.returnDeck]){
        assert.equal(world.sweep(point(s,411,y+1.7),point(s+4,411,y+1.7),1.45),null);
        const rail=world.sweep(point(s,411,y+1.7),point(s,411,y-1.22),.01);
        assert.equal(rail.object,'guideway');
        assert.ok(rail.bottom>53);
      }
    }
    assert.equal(world.sweep(point(PAD-310,0,20),point(PAD+310,0,20),24),null);
    assert.equal(world.sweep(point(PAD,0,0),point(PAD,0,320),24),null);
  }
});

test('Gateway keeps the native doorway clear of the actual Pad 2 crew, waiting bus and moving trucks',()=>{
  // The front of a bus can pass close to the approach while its rear
  // is still at the stand. Test both sets of separating axes.
  const parts=walkSolids26.filter(b=>Math.abs(G.s-b.s)<5);
  parts.push({s:G.s,c:G.c-3.5,l:2.4,w:7.6,h0:0});
  for(const heading of [0,Math.PI])for(let n=0;n<=4000;n++){
    const t=n*.02,c=padCrew(1,t,{s:0,c:0,heading});
    for(const p of c.people)assert.ok(Math.abs(PAD+p.s-G.s)>5||p.c<G.toe.c-.5);
    for(const v of c.trucks){
      const [offset,l,w]=SIZE[v.type],co=Math.cos(v.turn),sn=Math.sin(v.turn);
      const s=PAD+v.s+offset*co,z=v.c+offset*sn;
      for(const part of parts){
        if(part.h0>SIZE[v.type][3])continue;
        const x=s-part.s,u=z-part.c,a=part.l/2,b=part.w/2;
        const gap=Math.max(Math.abs(x)-Math.abs(co)*l/2-Math.abs(sn)*w-a,
          Math.abs(u)-Math.abs(sn)*l/2-Math.abs(co)*w-b,
          Math.abs(co*x+sn*u)-Math.abs(co)*a-Math.abs(sn)*b-l/2,
          Math.abs(sn*x-co*u)-Math.abs(sn)*a-Math.abs(co)*b-w);
        if(!(gap>.20))assert.fail(v.type+' at '+t+' meets '+part.kind+' ('+gap+')');
      }
    }
  }
});

test('station meshes have real-scale support and the doorway opens in the exact native direction',()=>{
  const service=new Line26(),scene=new LineScene26(0,openLight(),service);
  let tris=0;
  scene.group.traverse(m=>{
    if(!m.isMesh)return;
    const g=m.geometry;
    assert.ok(g.index.count>0&&g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    tris+=g.index.count/3;
  });
  assert.ok(tris>30000&&tris<80000,'complete guide, stations, trim and doors in '+tris+' triangles');
  for(const b of stops26){
    const eye=V(...point(b.s+.43,b.c+b.face*4.25,1.795));
    scene.refresh(eye,0);
    const station=scene.stations.find(q=>q.stop.id===b.id),car=scene.cars[service.cars[b.id]];
    const origin=V(...point(b.s,b.c,0));
    close(origin.distanceTo(new T.Vector3().setFromMatrixPosition(station.group.matrixWorld)),0);
    close(station.group.matrixWorld.determinant(),1);
    const inwards=V(0,-b.face,0);
    const ray=new T.Raycaster(eye,inwards,0,4.65);
    assert.equal(ray.intersectObject(station.group,true).length,0,b.id+' open portal');
    car.slide(b.face,0);
    const hit=ray.intersectObject(station.group,true);
    assert.ok(hit.some(q=>q.object.name==='line26.door-glass'));
    close(hit[0].distance,4.25-1.947,.075);
    car.slide(b.face,1);
    // Neither an open visual portal nor a crop in one eye erases the
    // opposite door. A second cast from inside should meet it.
    const other=new T.Raycaster(V(...point(b.s,b.c,1.64)),inwards,0,2.1);
    assert.ok(other.intersectObject(car.group,true).length>0);
  }
  scene.dispose();assert.equal(scene.group.children.length,0);
});

test('both eyes can read the full marquee from the approach and waiting area',()=>{
  const scene=new LineScene26(1,openLight(),new Line26());
  for(const {stop,m,group} of scene.stations){
    for(const f of [4.25,7,12])for(const ipd of [-.032,.032]){
      const eye=V(ipd,1.7,f*stop.face).applyMatrix4(m);
      scene.refresh(eye);
      for(const x of [-2.08,0,2.08])for(const y of [2.4,2.78,3.16]){
        const corner=V(x,y,2.483*stop.face).applyMatrix4(m);
        const direction=corner.clone().sub(eye);
        const ray=new T.Raycaster(eye,direction.clone().normalize(),0,direction.length()+.01);
        const hit=ray.intersectObject(group,true);
        assert.ok(hit.length>0,stop.id+' sign missing');
        close(hit[0].distance,direction.length(),.001);
      }
    }
  }
  scene.dispose();
});

test('actual static geometry is contained by the collision forms, including at the quarter turns',()=>{
  const scene=new LineScene26(1,openLight(),new Line26());
  scene.group.updateMatrixWorld(true);
  const r=RING.floor,tol=.0005;
  const forms=lineBoxes26.map(b=>({...b,sn:Math.sin(b.s/r),co:Math.cos(b.s/r)}));
  const rail=forms.filter(q=>q.zone==='transit');
  const {bays,span}=GUIDE26;
  const near=Array.from({length:bays},(_,i)=>rail.filter(b=>
    Math.abs(Math.atan2(Math.sin((i*span-b.s)/r),Math.cos((i*span-b.s)/r))*r)<span*.6));
  const p=new T.Vector3();
  function inside(b){
    const h=r-p.x*b.sn-p.z*b.co;
    return Math.abs(p.y-b.c)<b.w/2+tol&&Math.abs(p.x*b.co-p.z*b.sn)<b.l/2+tol&&
      h>b.bottom-tol&&h<b.h+tol;
  }
  function check(root,list){
    root.traverse(q=>{
      if(!q.isMesh)return;
      const v=q.geometry.attributes.position;
      for(let i=0;i<v.count;i++){
        p.fromBufferAttribute(v,i).applyMatrix4(q.matrixWorld);
        const parts=list??near[(Math.round(Math.atan2(p.x,p.z)*r/span)+bays)%bays];
        if(!parts.some(inside))assert.fail(q.name+' is outside its collision register at '+p.toArray());
      }
    });
  }
  for(const {stop,group} of scene.stations)check(group,forms.filter(b=>b.zone===stop.id));
  check(scene.track);
  scene.dispose();
});

test('visits borrow a single actual stop and return its exact Ring frame on exit',()=>{
  const service=new Line26(),scene=new LineScene26(1,openLight(),service);
  const patch=new T.Group();
  for(const b of [H,V2,H]){
    const station=scene.stations.find(q=>q.stop===b),car=scene.cars[service.cars[b.id]];
    const old=station.group.matrix.clone(),frame=frame24(b.id);
    scene.refresh(V(...point(b.s,b.c,2)),10);
    for(let i=0;i<3;i++)scene.borrow(b.id,patch);
    assert.equal(patch.children.length,1);
    assert.equal(car.group.parent,station.group);
    assert.equal(station.group.parent,patch);
    patch.updateMatrixWorld(true);
    const eye=new T.Vector3().setFromMatrixPosition(car.group.matrixWorld);
    close(distance(frame.ring(eye),point(b.s,b.c,GUIDE26.platform)),0);
    scene.returnVisit();
    assert.equal(station.group.parent,scene.group);
    assert.ok(old.equals(station.group.matrix));
    assert.equal(patch.children.length,0);
  }
  scene.dispose();
});

test('the occupied car and counter-car move once and keep the original express sight line',()=>{
  const service=new Line26(),scene=new LineScene26(0,openLight(),service);
  const m=service.trip={...journey26(H.id,V2.id),car:0,empty:2};
  for(const t of [0,m.rise+.3,m.join+.725,m.leave+15,m.brake-25,m.lower,m.dock,m.duration]){
    service.present(t);
    const p=ride26(m,t),eye=V(...point(p.s,p.c,p.h+1.7));
    scene.refresh(eye,17);
    for(const [id,q] of [[0,p],[2,ride26(m,t,true)]]){
      const car=scene.cars[id].group;
      assert.equal(car.parent,scene.group);
      const matrix=car.matrixWorld.clone();
      close(matrix.determinant(),1);
      assert.ok(matrix.equals(lineFrame26(q.s,q.c,q.h)));
      scene.refresh(eye.clone().add(V(.016,.032,.014)),17);
      assert.ok(matrix.equals(car.matrixWorld));
    }
    if(p.stage==='rail'){
      assert.equal(p.c,LINE.c);
      close(eye.distanceTo(V(...rideEye(p))),0);
      for(const dx of [-.38,.38]){
        const sight=V(dx,-.07,-1).transformDirection(scene.cars[0].group.matrixWorld);
        const hits=new T.Raycaster(eye,sight,0,5).intersectObject(scene.group,true);
        assert.ok(hits.length>0);
        assert.ok(hits.every(q=>q.object.material.transparent),'unobstructed panoramic light');
      }
    }
  }
  scene.dispose();
});

test('stereo eyes on opposite sides of each hysteresis threshold keep the same close geometry',()=>{
  const scene=new LineScene26(0,openLight(),new Line26()),a=scene.stations[0],b=scene.cars[0];
  const skip={refresh(){}},camera=new T.PerspectiveCamera(82,1,.05,15000);
  const ring={line26:scene,stereo26:true,stereoCenter26:V(),light:openLight(),camera,group:new T.Group(),
    inverse:new T.Matrix4(),eye:V(),ahead:V(),sites24:skip,ground:skip,trees:{...skip,close:{group:{visible:false}}},
    houses:skip,gardens:skip,ones:skip,life:skip,city:skip,gateway:skip,paths26:skip};
  for(const [mesh,at,enter,leave] of [[a.detail,a.paint.at,130,171],[b.detail,b.paint.at,62,83]]){
    const check=(d,visible)=>{
      ring.stereoCenter26.copy(at).add(V(0,d,0));
      for(const lens of [-.032,.032]){
        camera.position.copy(ring.stereoCenter26).add(V(0,lens,0));
        camera.updateMatrixWorld(true);
        OpenRing.prototype.see.call(ring);
        assert.equal(mesh.visible,visible);
        close(ring.light.uEye.value.distanceTo(camera.position),0);
        close(ring.eye.distanceTo(ring.stereoCenter26),0);
      }
    };
    check(2,true);
    check(leave-.009,true);check(leave+.009,false);
    check(enter+.009,false);check(enter-.009,true);
    check(leave+300,false);
  }
  scene.dispose();
});
