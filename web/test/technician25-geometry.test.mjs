// Measure the unchanged aircraft, ladder, tool artwork and two physical
// eye positions together. No canvas, GL context or flight build. MIT.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildCraft} from '../src/craft-parts.js';
import {moved} from '../src/craft-mesh.js';
import {GROUND,NOSE,halfSpan,poseAll} from '../src/craft-shape.js';
import {LADDER,hatchway} from '../src/walk-hatch.js';
import {SERVICE25} from '../src/service25-art-tile.js';
import {PATCH25,LADDER25,STAND25,LENS25,clear25} from '../src/technician25-route.js';

const r=SERVICE25.droneRadius;
const near=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<e,x+' expected '+y);
const xyz=p=>new T.Vector3(p.x,p.y,p.z);
function checkVertex(x,y,z){
  if(x< -10-r||y>1.6+r)return;
  for(const dx of [-r,r])for(const dz of [-r,r]){
    const p={x:x+dx,y:0,z:z+dz};
    if(clear25(p,p))assert.fail('unprotected airframe vertex '+[x,y,z]);
  }
}

test('pressurized apron, open port ladder, work stand and 0.32 m swept clearance match the drawing',()=>{
  near(GROUND,-3);near(r,.32);near(STAND25.y-GROUND,1.65);
  near(LADDER25.x,LADDER.foot[0]);near(LADDER25.z,LADDER.foot[2]-.8);
  near(xyz(PATCH25).distanceTo(new T.Vector3(...SERVICE25.centre)),0);
  near(SERVICE25.normal[0]/SERVICE25.normal[2],.4526);
  const hatch=hatchway();
  let n=0;
  hatch.traverse(m=>{
    if(!m.geometry)return;
    const pos=m.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      checkVertex(pos.getX(i),pos.getY(i),pos.getZ(i));n++;
    }
    m.geometry.dispose();m.material.dispose();
  });
  assert.ok(n>1000);
  // At each station the widest plan in the preceding radius belongs
  // to the aft end. Test both sides with the full lateral radius added.
  for(let i=-10000;i<=1000*(NOSE+r);i++){
    const x=i/1000;
    for(const sign of [-1,1]){
      const p={x,y:0,z:sign*(halfSpan(x-r)+r)};
      assert.equal(clear25(p,p),false);
    }
  }
});

test('all three real wing meshes, doors, lowered gear and extended probe clear the working views',()=>{
  const poses=poseAll({probe:1,gear:1});
  for(const tier of [0,1,2]){
    const {craft}=buildCraft(tier,true);
    const vertices=new Float32Array(craft.pos.length);
    for(let i=0;i<craft.bone.length;i++){
      const p=moved(poses[craft.bone[i]],craft.pos.slice(3*i,3*i+3));
      checkVertex(...p);vertices.set(p,3*i);
    }
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.BufferAttribute(vertices,3));
    shape.setIndex(new T.Uint32BufferAttribute(craft.idx,1));
    const ship=new T.Mesh(shape,new T.MeshBasicMaterial({side:T.DoubleSide}));
    for(const p of [LENS25,STAND25]){
      const origin=xyz(p),delta=xyz(PATCH25).sub(origin);
      const distance=delta.length(),ray=new T.Raycaster(origin,delta.normalize());
      const hit=ray.intersectObject(ship,false)[0];
      assert.ok(hit,'no leading edge under the patch at tier '+tier);
      near(hit.distance,distance,.045);
      assert.ok(hit.distance>r);
    }
    shape.dispose();ship.material.dispose();
  }
});
