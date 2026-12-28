// Geometry, placement and contact receipts for the same frame used in flight.
// No canvas, browser, GPU, external data or live wall clock. MIT.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {SAS,START} from '../src/core.js';
import {RE} from '../src/frames.js';
import {DOWNTOWNS,towers} from '../src/earth-lights.js';
import {SKYLINE15,skylineSites15,world15} from '../src/skyline15-plan.js';
import {SKIN15,makeLandmark15} from '../src/skyline15-shapes.js';
import {Skyline15} from '../src/skyline15.js';
import {makeAirspace} from '../src/airspace.js';
import {CityGuard} from '../src/city-guard.js';
import {DfwGuard} from '../src/dfw-guard.js';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {built,start,vessel} from './city-guard-flight.mjs';

const find=name=>SKYLINE15.find(q=>q.name===name);
const close=(a,b,eps=.000001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
const tower=find('Reunion Tower'), plaza=find('Bank of America Plaza');
const camera = ()=>({cam:[0,0,4],earth:{night:{near:new THREE.Group(),share:.3,
  uniforms:{uDark:{value:0},uTime:{value:0},uDay:{value:new THREE.Vector3()}}}}});

test('all surveyed Dallas towers stay at their supplied coordinates and share the flight core datum',()=>{
  assert.equal(SKYLINE15.length,41);
  assert.equal(new Set(SKYLINE15.map(q=>q.id)).size,41);
  assert.equal(SKYLINE15.filter(q=>q.city==='Dallas').length,13);
  assert.equal(SKYLINE15.filter(q=>q.city==='Fort Worth').length,16);
  assert.equal(SKYLINE15.filter(q=>q.city==='Las Colinas').length,12);
  for(const [q,lat,lon,h] of [[tower,32.7755,-96.8089,171],[plaza,32.7787,-96.8019,281]]){
    close(q.x,(lon-START.lon)*111195*Math.cos(START.lat*Math.PI/180));
    close(q.y,(lat-START.lat)*111195);
    close(q.h,h);
  }
  for(const q of SKYLINE15){
    close(q.base,-(q.x*q.x+q.y*q.y)/(2*RE));
    if(q.city==='Dallas'){
      close(START.lat+q.y/111195,q.lat);
      close(START.lon+q.x/(111195*Math.cos(START.lat*Math.PI/180)),q.lon);
    }
    assert.ok(Math.hypot(q.x,q.y)>8000 && Math.hypot(q.x,q.y)<39000);
  }
});

test('the 136 native plots and the new skyline stay separate, including the Dallas street start',t=>{
  let min=Infinity,street=Infinity;
  for(const town of DOWNTOWNS){
    const old=towers({...town,lat0:START.lat,lon0:START.lon});
    assert.equal(old.length,town.count);
    const c=Math.cos(old[0].turn),s=Math.sin(old[0].turn);
    const here=SKYLINE15.filter(q=>q.city===town.name);
    const all=old.concat(here);
    for(let i=0;i<all.length;i++)for(let j=0;j<i;j++){
      const a=all[i],b=all[j],x=a.x-b.x,y=a.y-b.y;
      const gap=Math.max(Math.abs(x*c+y*s)-(a.w+b.w)/2,Math.abs(-x*s+y*c)-(a.d+b.d)/2);
      min=Math.min(gap,min);
      assert.ok(gap>2,[town.name,i,j,gap].join(' '));
      if(i<old.length)assert.ok(Math.hypot(x,y)>94);
    }
    if(town.name==='Dallas')for(const q of here){
      const x=q.x-(town.lon-START.lon)*111195*Math.cos(START.lat*Math.PI/180);
      const y=q.y-(town.lat-START.lat)*111195;
      const edge=Math.abs(-s*x+c*y+142.5)-q.d/2;
      street=Math.min(street,edge);
      assert.ok(edge>16,'street margin '+q.name+' '+edge);
    }
  }
  t.diagnostic('Minimum separating axis gap '+min.toFixed(2)+' m, street centerline to nearest new face '+street.toFixed(2)+' m');
});

test('Reunion has a real lattice and 259 unique lamps around the drum. Plaza has its own dark facade',()=>{
  const shape=makeLandmark15(tower);
  assert.equal(shape.lights.length,259);
  assert.equal(new Set(shape.lights.map(({p})=>p.join(','))).size,259);
  for(const {p:[x,y,z]} of shape.lights)close(Math.hypot(x,y,z-(171-18.6-.17)),18.6);
  assert.ok(shape.finish.filter((v,i)=>i%3===2&&v===SKIN15.truss).length>8000);
  const bank=makeLandmark15(plaza);
  for(let i=0;i<bank.finish.length;i+=3)if(bank.finish[i+2]===SKIN15.outline)
    assert.ok(Math.max(...bank.tint.slice(i,i+3))<.03);
  assert.ok(bank.finish.includes(SKIN15.outline));
});

test('the shared scene keeps finite surfaces, contact geometry, clocks and light uniforms across a tier change',t=>{
  const ctx=camera(),night=ctx.earth.night,m=new Skyline15(ctx);
  const sites=skylineSites15();
  assert.equal(m.group.parent,night.near);
  assert.equal(m.wall.uniforms.uDark,night.uniforms.uDark);
  assert.equal(m.lamp.uniforms.uTime,night.uniforms.uTime);
  assert.equal(m.wall.defines.CLOUD15,1);
  let draws=0,count=0;
  m.group.traverse(o=>{
    if(!o.geometry)return;
    draws++;
    for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
    if(!o.isMesh)return;
    const p=o.geometry.attributes.position,n=o.geometry.attributes.normal;
    const shift=o.parent.position;
    for(let j=0;j<n.count;j++)assert.ok(Math.hypot(n.getX(j),n.getY(j),n.getZ(j))>.99,'degenerate triangle on '+o.name);
    let i=0;
    for(const q of SKYLINE15.filter(q=>o.name==='landmarks '+q.city)){
      const b=sites.find(b=>b.id===q.id),a=b.triangles;
      assert.equal(b.kind,'landmark');
      assert.ok(a.length%9===0 && a.length/9<=24576);
      close(b.h-q.base,q.h,.08);
      const c=Math.cos(q.angle),s=Math.sin(q.angle);
      for(let k=0;k<a.length;k+=3,i++){
        close(p.getX(i)+shift.x,a[k],.0021);
        close(-p.getZ(i)-shift.z,a[k+1],.0021);
        close(p.getY(i)+shift.y,a[k+2],.0001);
        const x=a[k]-b.s,y=a[k+1]-b.c;
        assert.ok(Math.abs(x*c+y*s)<=b.l/2 && Math.abs(-x*s+y*c)<=b.w/2);
        assert.ok(a[k+2]>=b.bottom && a[k+2]<=b.h);
      }
    }
    assert.equal(i,p.count);count+=i/3;
  });
  assert.ok(draws<=6 && count<12000);
  t.diagnostic(count+' triangles in '+draws+' batches including lights');
  night.share=.74;night.uniforms.uDark.value=1;
  m.update(ctx);
  assert.equal(m.wall.defines.CLOUD15,undefined);
  assert.ok(m.group.children.every(g=>g.visible));
  ctx.cam=[0,0,170000];m.update(ctx);
  assert.ok(m.group.children.every(g=>!g.visible));
  assert.equal(sites,skylineSites15());
  m.dispose();
  assert.equal(night.near.children.length,0);
});

for(const plain of [false,true])test((plain?'Plain JS':'Wasm')+' · all 41 buildings block a sweep, with daylight through the Chase crown and clearance over the roof',()=>{
  const world=makeAirspace({flat:true,landscape:false,sites:skylineSites15(),plain});
  assert.equal(world.native,!plain);
  const cast=(q,z,x=0)=>world.cellSweep(world15(q,x,-q.d-10,z),world15(q,x,q.d+10,z),.21);
  for(const q of SKYLINE15){
    const h=cast(q,30);assert.equal(h?.id,q.id);
    assert.ok(h.fraction>0 && h.fraction<1);
    assert.notEqual(cast(q,q.h+1)?.id,q.id);
  }
  const chase=find('JPMorgan Chase Tower');
  assert.equal(cast(chase,chase.h-20),null);
  assert.equal(cast(chase,chase.h-20,14)?.id,chase.id);
  const a=world15(plaza,-70,0,69),b=world15(plaza,70,0,69);
  assert.equal(world.sweep(a,b,5)?.id,plaza.id);
  const core={s:{qw:1,qx:0,qy:0,qz:0,gear:1}};
  world.contact(core,a,null);
  assert.equal(world.contact(core,b,a)?.id,plaza.id);
});

const moduleFile=existsSync(built)?built:fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url));
test('a 13-second hands-off Dallas street pass clears both the native and the added towers',
  {skip:!existsSync(moduleFile)&&'Build the flight module first'},async()=>{
    const c=await vessel(moduleFile);
    for(const guard of [0,1]){
      const city=new CityGuard();
      city.dfw=new DfwGuard({group:{children:[]}});
      start(c,SCENE.streets,0,guard);
      const input=handsFor(c.s,c.deck,SAS),begin=c.s.t;
      for(let i=0;i<650;i++)city.step(c,input,1);
      close(c.s.t-begin,13);
      assert.equal(city.dfw.sites.filter(b=>b.kind==='landmark').length,41);
      assert.equal(c.s.crashed,0);
      assert.equal(city.hit,null);
      assert.equal(city.takes,0);
    }
  });
