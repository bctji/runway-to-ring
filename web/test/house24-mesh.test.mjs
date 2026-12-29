// Metric checks on the surfaces the player actually sees. MIT.
import {after,test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {House24,createHouse24,restoreHouse24,stepHouse24,actHouse24,walkHouse24,
  dimensions24 as d,portals24,stations24 as S,stair24,desktop24} from '../src/house24.js';
import {walls24} from '../src/house24-plan.js';

const house=new House24();
after(()=>house.dispose());
const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,a+' expected '+b);
const mesh=name=>house.group.getObjectByName(name);
const opaque=()=>house.group.children.filter(m=>m.visible&&m.material.depthWrite);
const transparent=()=>house.group.children.filter(m=>m.visible&&m.material.transparent);
const hit=(p,v,far=25,items=opaque())=>new T.Raycaster(new T.Vector3(...p),new T.Vector3(...v).normalize(),0,far)
  .intersectObjects(items,false)[0];
function update(state){
  const before=structuredClone(state);
  house.update(state,.02);
  house.group.updateMatrixWorld(true);
  assert.deepEqual(state,before);
}
function sight(p,eye=d.eye){
  const {x,y,z,yaw,pitch}=p;
  return hit([x,y+eye,z],[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)]);
}

test('Court 01 silhouette and all 25 stationary window openings admit light through real cuts',()=>{
  update(createHouse24());
  const bounds=new T.Box3().setFromObject(house.group,true);
  near(bounds.max.x-bounds.min.x,17.912,.016);near(bounds.max.y,9.83,.016);
  near(bounds.min.z,-14);near(bounds.max.z,2.6095);
  const panes=transparent();let count=0;
  for(const wall of walls24)for(const hole of wall.holes){
    if(!['window','light','fixed'].includes(hole.kind))continue;
    const y=(hole.hi+hole.lo)/2+.16*(hole.hi-hole.lo),u=hole.x+hole.w*.145;
    const normal=wall.axis==='x'?[wall.n,0,0]:[0,0,wall.n];
    const at=t=>wall.axis==='x'?[wall.at+wall.n*t,y,u]:[u,y,wall.at+wall.n*t];
    const name=wall.name+' at '+u;
    const inv=normal.map(x=>-x);
    const pane=hit(at(.4),inv,.72,panes);
    assert.ok(pane,name+' has a real pane');
    assert.ok(pane.face.normal.dot(new T.Vector3(...normal))>.999,name+' faces the shaded side outside');
    assert.equal(hit(at(.4),inv,.717),undefined,name+' admits light from the yard');
    assert.equal(hit(at(-.318),normal,.717),undefined,name+' sees out');
    count++;
  }
  assert.equal(count,25);
  for(const key of ['sofa','window','patio','balcony'])assert.equal(sight(S[key]),undefined,key+' sightline');
  assert.ok(hit([-6.184,.679,1.915],[0,0,-1],1),'solid stone below bay');
  assert.ok(hit([-6.184,3.037,1.915],[0,0,-1],1),'solid course above bay');
});

test('each portal has a physical leaf that clears a suited visitor on both sides when open',()=>{
  const h=createHouse24();
  for(const target of [false,true]){
    for(const key of Object.keys(h.doors))h.doors[key]=target;
    stepHouse24(h,4);update(h);
    for(const [id,d] of Object.entries(portals24)){
      const vector=d.axis==='x'?[1,0,0]:[0,0,1];
      for(const y of [.19,1.25,1.91])for(const u of [-.241,0,.241]){
        for(const sign of [-1,1]){
          const from=d.axis==='x'?[d.x-.4*sign,d.y+y,d.z+u]:[d.x+u,d.y+y,d.z-.4*sign];
          const solid=hit(from,vector.map(x=>x*sign),.8,house.group.children.filter(m=>m.visible));
          assert.equal(!!solid,!target,id+' at '+[y,u,sign]);
        }
      }
    }
  }
});

test('garage sections remain rigid around the curve, including after restore',()=>{
  const h=createHouse24(),g=mesh('Garage · overhead sections').geometry;
  update(h);
  const p=g.attributes.position,ix=g.index;
  const base=p.array.slice();
  const a=new T.Vector3(),b=new T.Vector3(),c=a.clone(),v=b.clone();
  h.doors.garage=true;
  for(let i=1;i<=19;i++){
    stepHouse24(h,2.72/19,S.driveway);update(restoreHouse24(h));
    for(let j=0;j<ix.count;j+=3){
      const u=ix.getX(j),w=ix.getX(j+2);
      a.fromBufferAttribute(p,u);b.fromBufferAttribute(p,w);
      c.fromArray(base,3*u);v.fromArray(base,3*w);
      near(a.distanceTo(b),c.distanceTo(v),5e-6);
    }
  }
  for(let j=0;j<p.count;j++)assert.ok(p.getY(j)>2.88);
  h.doors.garage=false;stepHouse24(h,3,S.driveway);update(h);
  assert.deepEqual(p.array,base);
});

test('uninterrupted route reaches real decks and stair treads with standing clearance',()=>{
  const h=createHouse24(),s=stair24;
  for(const id of Object.keys(h.doors))h.doors[id]=true;
  stepHouse24(h,4);update(h);
  for(let i=0;i<s.count;i++)for(const x of [s.x-.31,s.x+.31]){
    const y=d.floor+s.rise*(i+1),z=s.start-(i+.5)*s.run;
    const step=hit([x,y+1.976,z],[0,-1,0],2.03);
    assert.ok(step);near(step.point.y,y,.006);
  }
  const path=[[-.54,-2.58],[-5.95,-2.58],[-.97,-2.58],[-.97,-7.28],[-3.28,-7.28],
    [-.97,-7.28],[-.97,-3.18],[1.05,-3.18],[1.05,-9.39],[-.97,-9.39],[-.97,-12.36],
    [-.97,-2.32],[-6,-2.32],[-6,-.705],[-6,-2.32],[-.97,-2.32],[-.97,-6.99],[-4.34,-6.99],
    [-.97,-6.99],[-.97,-9.39],[1.05,-9.39],[1.05,-2.42],[5.14,-2.42],[5.14,3.61],
    [5.14,-4.45],[4.79,-4.45],[4.79,-2.42],[-.97,-2.42],[-.97,-15.22]];
  let p=S.approach;
  for(const [x,z] of path){
    const count=Math.ceil(Math.hypot(x-p.x,z-p.z)/.425);
    for(let j=0;j<count;j++){
      p=walkHouse24(p,(x-p.x)/(count-j),(z-p.z)/(count-j),h);
      if(!p.y)continue;
      const foot=hit([p.x,p.y+1.92,p.z],[0,-1,0],1.972);
      assert.ok(foot,'deck at '+JSON.stringify(p));
      near(foot.point.y,p.y,.028);
    }
    near(p.x,x);near(p.z,z);
  }
});

test('standing and seated eye see the fitted 4:3 CRT, and the host keeps the application texture',()=>{
  const h=createHouse24();
  update(h);assert.ok(!house.crt.mesh.visible);
  const texture=new T.Texture();let releases=0;
  texture.addEventListener('dispose',()=>releases++);
  house.setScreen(texture);
  assert.ok(actHouse24(h,'pc',S.pc));update(h);
  const crt=house.crt.mesh;
  assert.equal(crt.material.map,texture);near(desktop24.w/desktop24.h,4/3);
  assert.equal(sight(S.pc).object,crt);
  const seated=sight(desktop24.seat,0);
  assert.equal(seated.object,crt);
  near(seated.uv.x,.5,.008);near(seated.uv.y,.5,.008);
  for(const dx of [-.15,.15])for(const dy of [-.107,.107]){
    const s=desktop24.seat;
    const pixel=hit([s.x,s.y,s.z],[dx,desktop24.y+dy-s.y,desktop24.z-s.z]);
    assert.equal(pixel.object,crt);
    assert.equal(pixel.uv.x<.5,dx>0,'positive local X is screen-left');
  }
  house.setScreen(null);
  assert.ok(crt.material.map.isDataTexture);assert.equal(releases,0);
  texture.dispose();assert.equal(releases,1);
});

test('paint and lamps affect finished surfaces while glass, host state and ownership stay intact',()=>{
  const h=createHouse24();
  update(h);
  const decor=mesh('Brookhaven · porch and joinery');
  const colour=decor.geometry.attributes.color;
  const index=decor.userData.paint[0];
  const read=()=>[colour.getX(index),colour.getY(index),colour.getZ(index)];
  const initial=read();
  assert.ok(actHouse24(h,'paint',S.porch));assert.ok(actHouse24(h,'lights',S.foyer));
  update(h);
  assert.notDeepEqual(read(),initial);assert.equal(house.materials.lamps.value,0);
  for(let i=0;i<2;i++){assert.ok(actHouse24(h,'paint',S.porch));update(h)}
  assert.deepEqual(read(),initial);
  assert.ok(transparent().every(m=>m.material.forceSinglePass));
});

test('porch brick keeps its red bias at the darkest seams and door hardware clears the moulding',()=>{
  const h=createHouse24();update(h);
  const brick=house.materials.brick.map.image.data;
  let outliers=0;
  for(let i=0;i<brick.length;i+=4)if(brick[i+2]>brick[i]+40)outliers++;
  assert.equal(outliers,0,'unsigned shade underflow creates bright blue flecks');
  const door=portals24.front;
  for(const y of [.996,1.07,1.183]){
    const plate=hit([-.141,d.floor+y,.4],[0,0,-1],.7);
    assert.equal(plate.object.name,'front · raised panels');
    near(plate.point.z,door.z+.0465);
  }
  const lock=hit([-.104,d.floor+1.142,.355],[0,0,-1],.7);
  near(lock.point.z,door.z+.061);
});

test('both sink basins are recessed, the tiled cutout closes and the faucet clears the sill',()=>{
  update(createHouse24());
  const room=[mesh('Brookhaven · ground floor')];
  const height=(x,z)=>hit([x,d.floor+1.075,z],[0,-1,0],.7,room)?.point.y-d.floor;
  for(const sign of [-1,1]){
    near(height(-3.962+sign*.278,-9.586),.729);
    for(const v of [-.172,-.064,.096,.179]){
      for(const x of [.567,.585,.596,.612,.635]){
        const surface=height(-3.962+sign*x,-9.669+v);
        assert.ok(surface>=.917&&surface<.933,'counter and rim at '+x);
      }
    }
  }
  for(const y of [1.31,1.348,1.376,1.402]){
    const post=hit([-3.96,y,-9.58],[0,0,-1],.5,room);
    assert.ok(post.point.z> -9.93&&post.point.z< -9.88,'pipe in front of the window sill');
  }
});

test('physical alarm digits advance by host minutes and the CRT indicator follows its actual state',()=>{
  const h=createHouse24(),upper=mesh('Brookhaven · upper floor'),ink=upper.geometry.attributes.ink;
  const sample=(x,y,z)=>{
    const pixel=hit([x,y,z],[0,0,1],.62,[upper]);
    return ink.array.slice(pixel.face.a*4,pixel.face.a*4+3);
  };
  const digits=()=>{
    const centers=[.075,.031,-.031,-.075];
    const segments=[[0,.031],[-.015,.0155],[-.015,-.0155],[0,-.031],[.015,-.0155],[.015,.0155],[0,0]];
    return centers.map(x=>segments.reduce((acc,[dx,dy],j)=>
      acc+(sample(-4.506+x+dx,d.upper+.742+dy,-5.8)[0]>180?1<<j:0),0));
  };
  const lamp=()=>sample(-6.127,d.upper+1.051-.186,.18);
  update(h);
  const version=ink.version;
  assert.deepEqual(digits(),[0,102,79,63],'4:30');
  house.update(h,59.99,{time:59.99});
  assert.equal(ink.version,version);
  house.update(h,.01,{time:60});
  assert.deepEqual(digits(),[0,102,79,6],'4:31');
  house.update(h,0,{time:27000});
  assert.deepEqual(digits(),[6,91,63,63],'12:00 at midnight');
  assert.ok(lamp()[1]<128);
  h.pc=true;update(h);
  assert.deepEqual(digits(),[0,102,79,63],'fresh visit resets the time source');
  assert.ok(lamp()[1]>180);
});

test('finite indexed batches, bounded allocations and single-owner disposal',()=>{
  const a=new House24(),seen=new Map();
  const watch=item=>{
    if(!item||seen.has(item))return;
    seen.set(item,0);
    item.addEventListener('dispose',()=>seen.set(item,seen.get(item)+1));
  };
  let triangles=0,bytes=0;
  for(const mesh of a.group.children){
    const g=mesh.geometry,m=mesh.material;
    watch(g);watch(m);watch(m.map);
    for(const u of Object.values(m.uniforms||{}))if(u.value?.isTexture)watch(u.value);
    for(const attr of [g.index,...Object.values(g.attributes)]){
      assert.ok(attr.array.every(Number.isFinite),mesh.name);
      bytes+=attr.array.byteLength;
    }
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    triangles+=g.index.count/3;
  }
  assert.ok(triangles<64000&&bytes<2800000&&a.group.children.length<=18,
    JSON.stringify({triangles,bytes,calls:a.group.children.length}));
  const external=new T.Texture();let drops=0;
  external.addEventListener('dispose',()=>drops++);
  a.setScreen(external);a.dispose();a.dispose();
  assert.equal(a.group.children.length,0);assert.equal(drops,0);
  external.dispose();
  for(const n of seen.values())assert.equal(n,1);
});
