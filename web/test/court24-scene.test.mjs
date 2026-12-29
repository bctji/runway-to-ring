import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createCourt24,home24} from '../src/court24.js';
import {offset24,polar24} from '../src/court24-plan.js';

const ray=new T.Raycaster();
const V=(x,y,z)=>new T.Vector3(x,y,z);
function vertical(meshes,x,z,height=20){
  ray.set(V(x,height,z),V(0,-1,0));
  return ray.intersectObjects(meshes,false)[0];
}
function visible(meshes,from,to){
  ray.set(from,to.clone().sub(from).normalize());
  const h=ray.intersectObjects(meshes,false)[0];
  return h&&h.distance<from.distanceTo(to)?h:null;
}
for(const compact of [true,false]){
  const mode=compact?'compact, baked shade':'detail, sun shadows';
  test('Court buffers, grading, flight clearance and clock · '+mode,()=>{
    const start=performance.now();
    const site=createCourt24({compact,shadows:!compact}),{anchors,group}=site;
    const ms=performance.now()-start;
    group.updateMatrixWorld(true);
    const staticMeshes=group.children.filter(m=>m.isMesh&&(m.material.isMeshLambertMaterial||m.material.isMeshPhongMaterial));
    const ground=staticMeshes.filter(m=>m.material.aoMap);
    let tris=0,bytes=0,masked=0;const textures=new Set();
    assert.ok(ground.length===4);
    for(const m of group.children){
      const geo=m.geometry;
      const pos=geo.getAttribute('position');
      for(const attr of Object.values(geo.attributes)){
        bytes+=attr.array.byteLength;
        assert.equal(attr.count,pos.count,m.name);
        assert.ok(attr.array.every(Number.isFinite),m.name);
      }
      if(m.isMesh)tris+=(geo.index?.count??pos.count)/3;
      if(geo.index){
        assert.ok(geo.index.array.every(i=>i>=0&&i<pos.count),m.name);
        bytes+=geo.index.array.byteLength;
      }
      if(m.material.alphaTest)masked+=geo.index.count/3;
      if(m.material.map)textures.add(m.material.map);
      if(m.material.aoMap){
        textures.add(m.material.aoMap);assert.ok(geo.attributes.uv1);
        const shader={fragmentShader:T.ShaderLib.lambert.fragmentShader};m.material.onBeforeCompile(shader);
        assert.ok(shader.fragmentShader.includes('reflectedLight.directDiffuse *= vec3(ambientOcclusion'));
      }
    }
    const mapBytes=[...textures].reduce((total,t)=>total+t.image.data.byteLength,0);
    console.log({mode,ms:Math.round(ms),draws:group.children.length,tris,masked,bytes,mapBytes});
    assert.ok(group.children.length<=18);
    assert.ok(tris<(compact?85000:110000));
    assert.ok(masked<18000);
    assert.ok(mapBytes<9000000);
    for(const id of ['bulb','porch','garage','drive','transit','pilot','threshold','strip','lawn','yard','eye']){
      const [x,,z]=anchors[id],h=vertical(ground,x,z);
      assert.ok(h,id+' has no ground');
      assert.ok(Math.abs(h.point.y-site.ground(x,z))<.004,id+' mesh '+h.point.y+' vs '+site.ground(x,z));
    }
    for(let i=0;i<45;i++){
      const [x,z]=polar24(-1+i*.113,10.65);
      const h=vertical(ground,x,z);
      assert.ok(h&&Math.abs(h.point.y-site.ground(x,z))<.005,'walk '+[x,z]+' height '+h?.point.y);
    }
    assert.ok(Math.abs(vertical(staticMeshes,-8,11).point.y-.90)<.005,'bench');
    const [ex,ey,ez]=anchors.eye,eye=V(ex,ey,ez);
    const pilot=V(-6,1.63,11);
    const occluder=visible(staticMeshes,pilot,V(anchors.sock[0]+.14,3.08,anchors.sock[2]));
    assert.ok(!occluder,'wind streamer occluded by '+occluder?.object.name);
    // Preserve the core composition without relying on an HTML canvas.
    for(const [x,y,z] of [[-.54,1.57,0],[-5.87,4.85,1.25],[5.14,1.57,2.2],[-6,8.01,.83]]){
      const [X,Z]=offset24(home24,x,z);
      const h=visible(staticMeshes,eye,V(X,y,Z));
      assert.ok(!h,'view of '+[x,y,z]+' obstructed by '+h?.object.name+' at '+h?.point.toArray());
    }
    for(const z of [14.57,17,19.41]){
      const h=visible(staticMeshes,V(-84,.39,z),V(52,.39,z));
      assert.ok(!h,'departure obstructed by '+h?.object.name);
    }
    const drops=group.getObjectByName('Garden · travelling sprinkler');
    const sock=group.getObjectByName('Pilot field · wind streamer');
    const read=node=>node.geometry.attributes.position.array.slice();
    const before=read(drops),prev=read(sock);
    site.update(.333,{windX:-1,windZ:.2});
    assert.notDeepEqual(before,read(drops));assert.notDeepEqual(prev,read(sock));
    site.update(.333,{sprinkler:false});assert.equal(drops.visible,false);
    site.update(0);assert.deepEqual(before,read(drops));assert.deepEqual(prev,read(sock));
    let disposed=0;for(const m of textures)m.addEventListener('dispose',()=>disposed++);
    const parent=new T.Group();parent.add(group);site.dispose();site.dispose();
    assert.equal(disposed,textures.size);assert.equal(parent.children.length,0);
  });
}
