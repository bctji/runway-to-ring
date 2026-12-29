// No browser required. Check the exact surfaces driving the four shader paths
// and the full walker tree register, including an in-place handback.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { openLight } from '../src/ring-light.js';
import { Ground } from '../src/ring-ground.js';
import { LowLand } from '../src/ground-low.js';
import { NearGround } from '../src/ground-land.js';
import { NearGrass } from '../src/ground-grass.js';
import { NearTrees } from '../src/ground-trees.js';
import { sites24, siteFrame24, siteTrees24 } from '../src/site24-plan.js';
import { SITE_CLIP24, siteSurfaces24 } from '../src/site24-clip.js';
import { patch24, turn24 } from '../src/court24-plan.js';
import { tower24 } from '../src/riviera24-tower.js';
import { part24 } from '../src/riviera24-kit.js';

test('the tangent cut follows the real court and the complete hotel landscaping slab',()=>{
  assert.deepEqual(siteSurfaces24.homestead,{...patch24,grade:turn24.road});
  const shell=part24('tower');
  tower24(shell);
  const p=shell.solid.p, points=[];
  for(let i=0;i<p.length;i+=3)if(p[i+1]<0)points.push(p.slice(i,i+3));
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[2]);
  const {left,right,back,front,grade}=siteSurfaces24.riviera;
  assert.deepEqual([left,right,back,front],[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]);
  assert.ok(points.some(([x,y,z])=>x===left&&z===back&&Math.abs(y-grade)<1e-6));
  for(const id of Object.keys(sites24)){
    const {O,Y,Z}=siteFrame24(id);
    for(const n of [...O,Y[0],Y[2],Z[0],Z[2]])assert.ok(SITE_CLIP24.includes(n.toFixed(10)));
    // The cylinder rises above each flat property at its rear edge. At a
    // grazing angle a ray may clear the entire visible floor underneath.
    const b=siteSurfaces24[id],r=5000,eye=1.65;
    const hit=z=>z*(eye-b.grade)/(eye-(r-Math.sqrt(r*r-z*z)));
    assert.ok(hit(b.back)<b.back);
    assert.ok(hit(b.back*.5)>b.back+.085);
  }
});

test('flight floor, low walk, full walk, and grass share exactly one normally disabled mask',()=>{
  const light=openLight(),m=light.uVisit24;
  assert.deepEqual(m.value.toArray(),[0,0]);
  const q={ground:[[2,2],[2,2],[2,2]],gridFine:1,gridInner:4,gridCoarse:2,reach:10,
    grass:[{step:.3,side:4,blades:5,joints:1,wide:.02,spread:.1}]};
  const far=new Ground(light,{},q,0),low=new LowLand({ground:far});
  const near=new NearGround({...light,uGridAt:{value:new T.Vector2()}},q,{TIER:1});
  const grass=new NearGrass(new T.Group(),light,q,{TIER:1});
  const blades=grass.beds[0].mesh.material;
  for(const mat of [far.material,low.material,near.material,blades]){
    assert.equal(mat.uniforms.uVisit24,m);
    assert.ok(mat.fragmentShader.includes(SITE_CLIP24));
    assert.ok(mat.fragmentShader.includes('coveredBySite24(vPos, uEye, '+(mat===blades)+')'));
  }
  low.take();
  m.value.set(1,0);
  assert.ok(far.levels.every(mesh=>mesh.material.uniforms.uVisit24.value.x===1));
  low.giveBack();
  m.value.set(0,1);
  assert.ok(far.levels.every(mesh=>mesh.material.uniforms.uVisit24.value.y===1));
  far.dispose();low.dispose();grass.dispose();near.mesh.geometry.dispose();near.material.dispose();
});

test('full walk suppresses matching roots only while the detailed property owns them',()=>{
  const light=openLight(),q={leafSize:64,treeKinds:1,treesMid:180,treesNear:75,
    mostNear:90,mostMid:90,mostCast:90,mostClumps:1};
  const trees=new NearTrees(new T.Group(),new T.Group(),light,q,{TIER:1});
  for(const step of trees.steps)void step;
  for(const [id,site] of Object.entries(sites24)){
    const home=id==='homestead';
    const source=siteTrees24.filter(p=>p.zone===id);
    const outside={...source[0],s:site.s,c:site.c+(home?patch24.right:26)+.1};
    const legacy={...source[0],zone:undefined,s:site.s,c:site.c};
    const input=[...source,outside,legacy];
    trees.gather({treesNear:()=>input},site.s,site.c,new T.Matrix4());
    const count=(x,y)=>{
      light.uVisit24.value.set(x,y);
      trees.sort([0,1.6,0],[1,0,0],-1,90);
      return trees.kinds.reduce((n,k)=>n+k.near.geometry.instanceCount+k.mid.geometry.instanceCount,0);
    };
    assert.equal(count(0,0),input.length);
    assert.equal(count(+!home,+home),input.length);
    assert.equal(count(+home,+!home),home?1:2);
    assert.equal(count(0,0),input.length);
    assert.equal(trees.list.length,input.length);
  }
  trees.dispose();
});
