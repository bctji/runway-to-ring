// Validate the installed meshes and their physical ownership, without a
// renderer, browser, storage, audio device or clock. MIT.
import {after,test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Quarters23,dimensions23 as d,stations23,transit23,walk23,toSite23,fromSite23} from '../src/quarters23.js';
import {windows23} from '../src/quarters23-hull.js';
import {readings23,paint23} from '../src/quarters23-screen.js';
import {act23,create23,step23,snapshot23,restore23} from '../src/hab23.js';

const q=new Quarters23();
after(()=>q.dispose());
const close=(v,w,e=1e-6)=>assert.ok(Math.abs(v-w)<e,v+' vs '+w);
function apply(h,dt=.1){
  const before=snapshot23(h);
  q.update(h,dt);q.group.updateMatrixWorld(true);
  assert.deepEqual(h,before);
}
function action(h,id,t=0){
  assert.ok(act23(h,id),id+' denied by '+h.note);if(t)step23(h,t);
}
function site(inside=false){
  const h=create23();
  action(h,'commission',8);
  if(inside)action(h,'enter',6);
  return h;
}
function supply(h){
  action(h,'dispatch',28);action(h,'unload',4);action(h,'claim');
}
function hit(p,v,far=10,objects=q.group.children.filter(m=>m.visible&&m.material.depthWrite)){
  return new T.Raycaster(new T.Vector3(...p),new T.Vector3(...v).normalize(),0,far)
    .intersectObjects(objects,false)[0];
}
function sight({x,z,pitch,yaw}){
  return hit([x,d.eye,z],[Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch),Math.sin(yaw)*Math.cos(pitch)]);
}

test('feet and hardware share one yaw, floor and site for every approach',()=>{
  for(const yaw of [0,.5*Math.PI,1.144,-2.935,5.372]){
    const b={x:11.5,y:-.371,z:-62.25,yaw};
    const basis=new T.Group();
    basis.position.set(b.x,b.y+d.floor,b.z);basis.rotation.y=-yaw;
    for(const local of [d.entry,d.lock,d.outside,...Object.values(stations23)]){
      const world=toSite23(b,local),back=fromSite23(b,world);
      const point=basis.localToWorld(new T.Vector3(local.x,local.y,local.z));
      for(const k of ['x','y','z']){
        close(world[k],point[k]);
        close(local[k],back[k]);
      }
      close(local.yaw,back.yaw);
    }
    close(toSite23(b,d.outside).y,b.y);
  }
});

test('stone, suit and vehicle envelopes fit the two reserved circles',()=>{
  const h=site(true);supply(h);action(h,'expand',10);apply(h);
  for(const m of q.group.children){
    const g=m.geometry;
    const a=g.attributes.position,v=new T.Vector3();
    let foot=Infinity;
    for(let i=0;i<a.count;i++){
      v.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);
      const lab=m===q.annex||(m===q.glass.mesh&&v.x< -2.2);
      const bounds=lab?d.annex:d.envelope,origin=lab?d.expansion.x:0,r=lab?d.expansion.r:2.8;
      assert.ok(Math.hypot(v.x-origin,v.z)<r,m.name+' footprint');
      v.y+=d.floor;
      for(const k of ['x','y','z'])assert.ok(v[k]>=bounds[k+'0']-1e-6&&v[k]<=bounds[k+'1']+1e-6,m.name+' '+k);
      foot=Math.min(foot,v.y);
    }
    if(m===q.cabin||m===q.annex)close(foot,-.215);
  }
  for(const [origin,spread] of [[0,1.42],[-4,1.25]]){
    for(const sx of [-1,1])for(const sz of [-1,1]){
      close(hit([origin+sx*spread,-1,sz*1.105],[0,1,0]).point.y+d.floor,-.215);
    }
  }
});

test('inspection ports see both sides of the live site, and metal still occludes around them',()=>{
  const h=site(true);apply(h);
  const pane=q.glass.mesh;
  assert.ok(pane.material.transparent&&!pane.material.depthWrite);
  assert.equal(hit([-4.31,1.52,0],[-1,0,0],2,[pane]),undefined,'annex glass not installed');
  assert.equal(sight(stations23.window),undefined);
  assert.equal(sight(stations23.module).object,q.plug);
  for(const lab of [false,true]){
    if(lab){supply(h);action(h,'expand',10);apply(h)}
    for(const {x,y,halfWidth:w,annex} of windows23){
      if(annex!==lab)continue;
      for(const s of [-1,1]){
        for(const f of [-.52,0,.52]){
          const u=x+w*f;
          assert.ok(hit([u,y,0],[0,0,s],1.6,[pane]),'clear pressure pane at '+u);
          assert.equal(hit([u,y,0],[0,0,s]),undefined,'outside visible at '+u);
          assert.equal(hit([u,y,2*s],[0,0,-s],1.72),undefined,'reverse sight at '+u);
        }
        assert.equal(hit([x,d.eye,0],[0,0,s]),undefined,'eye height at '+x);
        assert.ok(hit([x,2.06,0],[0,0,s]),'crown at '+x);
        assert.ok(hit([x,1,0],[0,0,s]),'sill at '+x);
      }
    }
  }
  assert.equal(sight(stations23.lab),undefined);
  assert.ok(hit([-4.31,1.52,0],[-1,0,0],2,[pane]));
  assert.ok(hit([-4,.54,0],[-1,0,0]),'solid desk below the end port');
});

test('real door fractions, both directions and a paused drive leave the transit path clear',()=>{
  const objects=q.leaves.map(({mesh})=>mesh);
  const h=site();
  for(const id of ['enter','exit']){
    const incoming=id==='enter';
    action(h,id);
    let last=incoming?d.outside.x:d.entry.x;
    for(let i=0;i<300;i++){
      const p=transit23(h);
      q.update(h,.02);q.group.updateMatrixWorld(true);
      assert.ok(incoming?p.x<=last+1e-7:p.x>=last-1e-7);
      assert.equal(h.inner*h.outer,0);
      last=p.x;
      for(const {mesh,side,id:hatch} of q.leaves){
        close(mesh.position.z,.5*side*h[hatch]);
        const centre=hatch==='inner'?.96:2.16;
        // Minimum distance to the bounding box of the actual leaf. It
        // includes the seal, selector, grip and outermost stencil.
        const gap=Math.hypot(Math.max(0,Math.abs(centre-p.x)-.045),Math.abs(mesh.position.z));
        assert.ok(gap>d.radius,'clear of '+hatch+' at '+h.cycleTime);
      }
      if(i===50||i===250){
        action(h,'trip',3);apply(h);
        assert.deepEqual(transit23(h),p,'no time creep');
        assert.deepEqual(transit23(restore23(snapshot23(h))),p);
        const x=h.outer?2.16:.96;
        assert.equal(hit([x-.21,1.47,.047],[1,0,0],.42,[q.glass.mesh]),undefined,'glass retracted');
        assert.ok(hit([x-.21,1.47,.547],[1,0,0],.42,[q.glass.mesh]),'glass in pocket');
        for(const z of [-.259,0,.259])for(const y of [.27,1.14,1.93]){
          assert.equal(hit([x-.21,y,z],[1,0,0],.42),undefined,'through portal '+x);
        }
        action(h,'trip');
      }
      step23(h,.02);
    }
    const end=transit23(h);
    close(end.x,incoming?d.entry.x:d.outside.x);
    close(end.y,incoming?0:-d.floor);
    apply(h);
    for(const x of [.96,2.16]){
      assert.ok(hit([x-.1,1.17,.047],[1,0,0],.2,objects),'closed pressure door');
      assert.equal(hit([x-.1,1.47,.047],[1,0,0],.2,objects),undefined,'inspection port');
      assert.ok(hit([x-.1,1.47,.047],[1,0,0],.2,[q.glass.mesh]),'inspection port sealed');
    }
  }
});

test('the seal blocks walking until deployment is accepted and the annex is contiguous at boot height',()=>{
  const h=site(true);apply(h);
  const single=q.shadow;
  assert.ok(q.plug.visible&&!q.annex.visible);
  const first=walk23(d.entry,-9,0,h);
  assert.ok(first.x> -1.76);
  supply(h);action(h,'expand',4);step23(h,8,{expansionClear:false});apply(h);
  close(q.material.uniforms.assembly23.value.x,.4);
  close(q.material.uniforms.assembly23.value.y,1);
  assert.equal(q.shadow,single);assert.ok(!q.annex.visible);
  assert.deepEqual(walk23(first,-9,0,h),first);
  const saved=restore23(snapshot23(h));
  step23(saved,6,{expansionClear:true});apply(saved);
  assert.ok(saved.expanded&&q.annex.visible&&!q.plug.visible);
  assert.notEqual(q.shadow,single);
  for(const [proxy,limit] of [[single,-2],[q.shadow,-5.8]]){
    proxy.geometry.computeBoundingBox();
    const b=proxy.geometry.boundingBox;
    assert.ok(b.min.x<=limit&&b.max.x>2.55);
    close(b.min.y,0);
  }
  const corner=walk23(d.entry,-1,-3,saved);
  const blocked=walk23(corner,-50,0,saved);
  assert.ok(blocked.x> -1.7,'no tunnelling through the side of the connector');
  const lab=walk23(d.entry,-4.54,0,saved);
  close(lab.x,-4);
  assert.ok(walk23(lab,9,0,saved).x>.5);
  for(let i=0;i<=70;i++){
    const x=.54-i*.078;
    const deck=hit([x,.18,0],[0,-1,0],.35);
    assert.ok(deck,'solid deck at '+x);
    assert.ok(Math.abs(deck.point.y)<.01);
  }
  for(const y of [.32,1.05,1.8])for(const z of [-.26,0,.26]){
    assert.equal(hit([.54,y,z],[-1,0,0],5.49),undefined,'walkable aisle');
  }
});

test('the desk, mirrored gauges and storage compartment are readable and owned by the plant',()=>{
  const h=site(true);apply(h);
  for(const id of ['console','storage']){
    const target=sight(stations23[id]);
    assert.equal(target.object,q.screen.mesh,id);
    assert.ok(target.distance<1.1);
  }
  const bunk=sight(stations23.bunk);
  assert.ok(bunk.point.y>.53&&bunk.point.y<.72);
  for(const s of [-1,1]){
    const first=hit([1.538,.878,0],[0,0,s]);
    assert.equal(first.object,q.screen.mesh);
    assert.ok(hit([1.538,.878,0],[0,0,s],2,[q.cabin]).distance-first.distance>.003);
  }
  const count=id=>{
    const {mesh,boundary,perKit,perModule}=q.stores;
    const {start,count}=mesh.geometry.drawRange;
    return id==='kits'?(boundary-start)/perKit:(start+count-boundary)/perModule;
  };
  assert.equal(count('kits'),1);
  action(h,'leak');apply(h);assert.equal(q.material.uniforms.leak23.value,1);
  action(h,'repair');apply(h);assert.equal(count('kits'),0);
  supply(h);apply(h);assert.equal(count('kits'),2);assert.equal(count('modules'),1);
  const lamp=q.material.uniforms.lamp23;
  action(h,'trip');apply(h,.04);
  assert.ok(lamp.value>0&&lamp.value<.8);
  assert.equal(q.screen.mesh.visible,false);
  apply(h,1);assert.ok(lamp.value<.001);
  action(h,'trip');apply(h,1);assert.ok(q.screen.mesh.visible&&lamp.value>.99);
  for(const [id,text] of [['en','Cabin'],['es','Cabina'],['zh-Hans','居住舱']]){
    const reading=readings23(h,id),painted=[];
    paint23({fillRect(){},fillText(s){painted.push(s)}},reading);
    assert.ok(painted.some(t=>t.includes(text)));
    assert.ok(painted.includes(h.oxygenKPa.toFixed(1)));
    assert.ok(painted.includes(h.batteryWh.toFixed(0)));
    assert.ok(painted.includes(h.lockKPa.toFixed(0)+' kPa'));
  }
  for(const [id,axis] of [['pump','x'],['heat','y'],['isolate','z']]){
    const flag=q.material.uniforms.switches23.value;
    close(flag[axis],1);
    action(h,id);apply(h);close(flag[axis],0);
    action(h,id);apply(h);close(flag[axis],1);
  }
});

test('indexed buffers fit the cabin budget, survive revisits and dispose exactly once',()=>{
  const fresh=new Quarters23(),h=site(true);
  const buffers=new Set(),seen=new Map();
  let bytes=0,triangles=0,draws=0;
  function watch(item){
    if(!item||seen.has(item))return;
    seen.set(item,0);item.addEventListener('dispose',()=>seen.set(item,seen.get(item)+1));
  }
  for(const m of [...fresh.group.children,...fresh.shadows]){
    const g=m.geometry;
    for(const attr of [g.index,...Object.values(g.attributes)]){
      assert.ok(attr.array.every(Number.isFinite),m.name);
      bytes+=attr.array.byteLength;
    }
    assert.ok(g.index.array.every(k=>k<g.attributes.position.count));
    triangles+=g.index.count/3;
    buffers.add(g);
    watch(g);watch(m.material);watch(m.material?.map);
  }
  watch(fresh.material.uniforms.weave23.value);
  fresh.update(h,.02);supply(h);action(h,'expand',10);
  for(let i=0;i<180;i++){step23(h,.02);fresh.update(h,.02)}
  for(const m of fresh.group.children){
    assert.ok(buffers.has(m.geometry));
    if(m.visible)draws++;
  }
  assert.ok(draws<=9&&bytes<1450000&&triangles<32000,JSON.stringify({draws,bytes,triangles}));
  fresh.dispose();fresh.dispose();
  assert.equal(fresh.group.children.length,0);
  for(const n of seen.values())assert.equal(n,1);
});
