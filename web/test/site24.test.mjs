import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {openLight} from '../src/ring-light.js';
import {makeAirspace} from '../src/airspace.js';
import {home24,offset24,homes24} from '../src/court24-plan.js';
import {pool24} from '../src/riviera24-plan.js';
import {siteFrame24,sites24,siteBoxes24} from '../src/site24-plan.js';
import {SiteViews24} from '../src/site24.js';

const V=(...p)=>new T.Vector3(...p);
function ring(id,x,y,z){
  const {s,c}=sites24[id],a=s/5000;
  return V((5000-y)*Math.sin(a)-z*Math.cos(a),c+x,(5000-y)*Math.cos(a)+z*Math.sin(a));
}
const approx=(a,b)=>assert.ok(a.distanceTo(b)<1e-8,JSON.stringify([a,b]));
const visible=root=>{
  const found=[];
  root.traverseVisible(m=>{if(m.isMesh)found.push(m)});
  return found;
};

test('site coordinates use the spinward tangent, inward vertical and right-handed frame',()=>{
  assert.deepEqual(sites24,{homestead:{s:29431,c:306},riviera:{s:7516,c:270}});
  for(const id of Object.keys(sites24)){
    const {O,X,Y,Z}=siteFrame24(id);
    approx(V(...X).cross(V(...Y)),V(...Z));
    approx(V(...O),ring(id,0,0,0));
    approx(V(...O).addScaledVector(V(...X),11).addScaledVector(V(...Y),72).addScaledVector(V(...Z),-14),ring(id,11,72,-14));
  }
});

test('One live property from 1 km through walking distance and back through the station parent',()=>{
  const light=openLight(),scene=new T.Group(),sites=new SiteViews24(2,light);
  scene.rotation.set(.172,-.633,1.27);scene.position.set(1056,-987,1143);
  scene.add(sites.group);
  sites.refresh(V(0,15000,0),0);
  assert.equal(visible(sites.group).length,0);
  assert.equal(sites.group.children.flatMap(g=>g.children).length,0);
  const made=new Set(),materials=new Set();
  for(const id of Object.keys(sites24)){
    const at=ring(id,0,id==='homestead'?1.8:74,0);
    const station=sites.stations.find(s=>s.id===id);
    let group,geometries,original;
    for(const eye of [ring(id,0,1034,0),ring(id,0,222,0),at]){
      sites.refresh(eye,2);
      scene.updateMatrixWorld(true);
      const m=station.detail.group;
      assert.equal(m.parent,station.root);assert(station.root.visible&&m.visible);
      group??=m;assert.equal(group,m);
      assert.equal(station.root.children.length,1);
      const models=visible(group);
      assert(models.length>=14);
      const ids=models.map(m=>[m.uuid,m.geometry.uuid,m.material.uuid,m.geometry.index?.count]);
      geometries??=ids;assert.deepEqual(ids,geometries);
      const v=V(8,12,-19);
      approx(v.clone().applyMatrix4(m.matrixWorld),ring(id,8,12,-19).applyMatrix4(scene.matrixWorld));
      assert(!station.near&&!station.far);
      for(const o of models){
        const g=o.geometry;
        if(!made.has(g)){
          assert(g.attributes.position.array.every(Number.isFinite));
          if(g.index)assert(g.index.array.every(k=>k<g.attributes.position.count));
        }
        made.add(g);materials.add(o.material);
      }
      const p=station.detail;
      if(id==='homestead'){
        assert(p.court&&p.house&&p.trainer);
        assert(group.getObjectByName('Brookhaven · ground floor'));
        assert(group.getObjectByName('Brookhaven · upper floor'));
        assert(group.getObjectByName('Dappled canopy'));
        assert(group.getObjectByName('Street furniture'));
      }else assert(p.hotel?.water&&group.getObjectByName('Riviera · moving water'));
      assert.equal(light.uVisit24.value[id==='homestead'?'x':'y'],1)
    }
    const inner=new T.Group();
    const owned=sites.borrow(id,inner,sites.area,2,{sun:V(1,0,0),eclipse:false},0,false);
    sites.refresh(at,2);assert.equal(visible(sites.group).length,0);
    assert.equal(owned.group,group);assert.equal(inner.children[0],group);
    sites.returnVisit();sites.refresh(at,3);
    assert.equal(group.parent,station.root);assert.equal(inner.children.length,0);
    assert.deepEqual(visible(group).map(m=>[m.uuid,m.geometry.uuid,m.material.uuid,m.geometry.index?.count]),geometries)
  }
  const dropped=new Set();
  for(const resource of [...made,...materials])resource.addEventListener('dispose',()=>dropped.add(resource));
  sites.dispose();sites.dispose();
  assert.equal(dropped.size,made.size+materials.size);
  assert.equal(scene.children.length,0);
});

test('proxies cover the rotating residences, lift, terrace, and trees without blocking the street',()=>{
  assert.equal(new Set(siteBoxes24.map(b=>b.id)).size,siteBoxes24.length);
  for(const b of siteBoxes24){
    assert.ok(b.proxy&&b.l>0&&b.w>0&&b.h>b.bottom&&Number.isFinite(b.angle));
    assert.ok(Math.abs(b.c)+b.w/2<410);
  }
  for(const plain of [false,true]){
    const w=makeAirspace({plain,sites:siteBoxes24,landscape:false});
    const vertical=(id,x,z,top,end)=>w.sweep(ring(id,x,top,z).toArray(),ring(id,x,end,z).toArray(),0);
    const home=(x,z)=>vertical('homestead',x,z,20,.7);
    assert.equal(home(1.6,-10.5),null);
    assert.equal(home(-22,17),null);
    assert.equal(home(...offset24(home24,-3.16,-5.17)).id,'site24-brookhaven');
    assert.equal(home(...offset24(home24,5.14,-2.1)).id,'site24-garage');
    for(const [i,q] of homes24.entries()){
      assert.equal(home(...offset24(q,0,-4.6))?.id,'site24-house-'+i);
    }
    assert.equal(home(-7.62,-1.92)?.object,'tree');
    assert.equal(vertical('riviera',2,-7,99,68)?.id,'site24-terrace');
    assert.equal(vertical('riviera',2,-7,99,74),null);
    assert.equal(vertical('riviera',-1.4,9.3,99,73)?.id,'site24-lift');
    assert.equal(vertical('riviera',14,0,68,20),null);
    assert.equal(vertical('riviera',14,0,80,65)?.id,'site24-terrace');
    assert.equal(w.meshReads,0);
  }
});
