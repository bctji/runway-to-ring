// CPU tests exercise real station trees and the same attributes used in draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import {openLight} from '../src/ring-light.js';
import {Trees} from '../src/ring-trees.js';
import {RF,ROUND} from '../src/ring-land.js';
import {treesIn,SPECIES,CELLS,STRIDE} from '../src/ring-wood.js';
import {siteTrees24} from '../src/site24-plan.js';
import {WOOD,SHEETS} from '../src/ground-tree-shape.js';
import {CloseTrees24,closeLeafSize24,closeTreeSheets24} from '../src/close-trees24.js';

function create(){
  const light=openLight(),view=new CloseTrees24(light),eye=light.uEye.value;
  const at=(s,c,h)=>eye.set((RF-h)*Math.sin(s/RF),c,(RF-h)*Math.cos(s/RF));
  return {light,view,eye,at};
}
const amount=view=>view.group.children.reduce((n,m)=>n+(m.visible?m.geometry.instanceCount:0),0);
const nearby=(a,b,eps=1e-3)=>assert.ok(Math.abs(a-b)<eps,Math.abs(a-b)+' outside '+eps);

test('no extra geometry at range, during a district visit, or under the full walker renderer',()=>{
  const {view,light,eye,at}=create(),p=siteTrees24[0];
  assert.equal(view.refresh(eye),false);
  at(p.s,p.c,p.g+1.67);
  view.refresh(eye,p.zone);
  light.uNearM.value.z=90;light.uNear.value.copy(eye);
  view.refresh(eye);
  assert.equal(view.group.children.length,0);
  assert.equal(view.has(p.s,p.c),false);
  light.uNearM.value.z=0;
  assert.equal(view.refresh(eye),true);
  assert.equal(view.has(p.s,p.c),true);
  assert.equal(view.refresh(eye),false);
  light.uTime.value=777;
  view.refresh(eye);
  assert.equal(view.material.uniforms.uWind.value.w,777);
  light.uNearM.value.z=90;
  assert.equal(view.refresh(eye),true);
  assert.equal(view.has(p.s,p.c),false);
  assert.equal(amount(view),0);
  light.uNearM.value.z=0;
  view.refresh(eye);
  assert.equal(view.refresh(eye,p.zone),true);
  assert.equal(amount(view),0);
  view.dispose();
});

test('all new street trees are survey-rooted, oriented and instanced with stems and leaves',()=>{
  const {view,light,at}=create();
  assert.ok(siteTrees24.some(t=>t.zone==='homestead')&&siteTrees24.some(t=>t.zone==='riviera'));
  let most=0;
  for(const t of siteTrees24){
    const {s,c,g,h,own,kind}=t;
    view.refresh(at(s,c,g+1.6));
    assert.equal(view.has(s,c),true);
    assert.equal(view.has(s,c+.0001),false);
    assert.ok(amount(view)<=7&&amount(view)>0);
    most=Math.max(most,amount(view));
    const m=view.group.children.find(m=>m.name==='open.close.'+SPECIES[kind]);
    assert.ok(m.visible&&m.geometry.isInstancedBufferGeometry);
    const {aPut:p,aSize:z}=m.geometry.attributes;
    let same=0;
    for(let i=0;i<m.geometry.instanceCount;i++){
      const r=RF-Math.max(0,g)+.06;
      if(Math.hypot(p.getX(i)-r*Math.sin(s/RF),p.getY(i)-c,p.getZ(i)-r*Math.cos(s/RF))>.001)continue;
      same++;
      nearby(p.getW(i),own*6.283);
      nearby(z.getW(i),own);
      nearby(z.getX(i),h);nearby(z.getY(i),h);nearby(z.getZ(i),h);
    }
    assert.equal(same,1);
  }
  assert.ok(most>=5);
  for(const m of view.group.children){
    assert.equal(m.material,view.material);
    for(const key of ['uSun','uTime','uEye','uGlow','uAir'])assert.equal(m.material.uniforms[key],light[key]);
    const {position,aLook}=m.geometry.attributes;
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(m.geometry.index.count/3<2400);
    let top=-1,low=1,leaf=0,branch=0;
    for(let i=0;i<position.count;i++){
      if(aLook.getX(i)===WOOD){
        branch++;
        top=Math.max(top,position.getY(i));low=Math.min(low,position.getY(i));
      }else leaf++;
    }
    assert.ok(top>.4&&low<0&&branch>300&&leaf>600);
  }
  const pixels=closeTreeSheets24();
  assert.equal(pixels,view.atlas.image.data);
  assert.equal(pixels.length,closeLeafSize24**2*4*SHEETS.length);
  assert.ok(pixels.some((v,k)=>k%4===3&&v===0)&&pixels.some((v,k)=>k%4===3&&v>250));
  const resources=[...view.group.children.map(m=>m.geometry),view.material,view.atlas];
  let releases=0;
  for(const r of resources)r.addEventListener('dispose',()=>releases++);
  view.dispose();view.dispose();
  assert.equal(releases,resources.length);
  assert.equal(view.group.children.length,0);
  assert.equal(view.refresh(at(0,0,0)),false);
});

test('stems transfer at 14 m, persist to 18 m and remain visible on a pass just above the crown',()=>{
  const {view,at}=create(),q=siteTrees24[0];
  const seen=(d,h=q.g+1.67)=>{
    view.refresh(at(q.s,q.c+d,h));
    return view.has(q.s,q.c);
  };
  assert.equal(seen(15.9),false);
  assert.equal(view.keep(q.s,q.c),true);
  assert.equal(seen(13.9),true);
  assert.equal(seen(17.7),true);
  assert.equal(seen(18.1),false);
  assert.equal(seen(15.7),false);
  assert.equal(seen(0,q.g+q.h+10),true);
  assert.equal(seen(0,q.g+q.h+20),false);
  assert.equal(seen(45),false);
  assert.equal(view.keep(q.s,q.c),false);
  view.dispose();
});

test('legacy trees cross the last partial cell at spoke zero in both directions',()=>{
  const {view,at}=create();
  for(const cell of [0,CELLS-1]){
    const {data}=treesIn(cell);
    let match;
    for(let i=0;i<data.length;i+=STRIDE){
      const [s,c,g,h,kind]=data.subarray(i,i+STRIDE);
      if(Math.min(s,ROUND-s)<8&&h>4&&SPECIES[kind]!=='shrub'){
        match={s,c,g};break;
      }
    }
    assert.ok(match);
    view.refresh(at(cell ? .2 : ROUND-.2,match.c,match.g+1.6));
    assert.ok(view.has(match.s,match.c));
    assert.ok(view.keep(match.s,match.c));
  }
  view.dispose();
});

test('the active grove is capped and repeated refreshes keep the same instance buffers',()=>{
  const {view,eye,at}=create();
  view.refresh(at(21804.59,-316.43,1.9));
  assert.equal(amount(view),7);
  const versions=view.group.children.map(m=>m.geometry.attributes.aPut.version);
  for(let i=0;i<30;i++)assert.equal(view.refresh(eye),false);
  assert.deepEqual(view.group.children.map(m=>m.geometry.attributes.aPut.version),versions);
  view.dispose();
});

test('low-tier Trees keeps just the surveyed shadow during promotion, restoring the billboard on exit',()=>{
  const {at,light,view}=create();
  const trees=new Trees(light,{trees:[null,null],leaves24:closeTreeSheets24()},
    {trees:1100,treeFar:620,treeShare:.4,treeShades:300,shadeFar:400},0);
  const q=siteTrees24[0],r=RF-q.g+.25,x=r*Math.sin(q.s/RF),z=r*Math.cos(q.s/RF);
  function count(attr,n){
    let hits=0;
    for(let i=0;i<n;i++)if(Math.hypot(attr.getX(i)-x,attr.getY(i)-q.c,attr.getZ(i)-z)<.001)hits++;
    return hits;
  }
  for(const [d,expected] of [[14.2,false],[13.8,true],[17.7,true],[18.2,false]]){
    trees.refresh(at(q.s,q.c+d,1.67));
    assert.equal(trees.close.has(q.s,q.c),expected);
    assert.equal(count(trees.foot,trees.mesh.geometry.instanceCount),expected?0:1);
    assert.equal(count(trees.alone,trees.shade.geometry.instanceCount),1);
  }
  trees.dispose();view.dispose();
});
