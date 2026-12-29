import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Riviera24,createRiviera24 as create,stationsRiviera24 as stations,stepRiviera24 as step,
  actRiviera24 as act,eyeRiviera24 as eye,rideRiviera24 as ride,levels24,pool24} from '../src/riviera24.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
function meshes(group){
  const found=[];group.updateMatrixWorld(true);
  group.traverseVisible(m=>{if(m.isMesh)found.push(m)});
  return found;
}
function cast(scene,from,to){
  const ray=new T.Raycaster(from,to.clone().sub(from).normalize(),0,from.distanceTo(to));
  return ray.intersectObjects(meshes(scene.group).filter(m=>!m.material.transparent),false)[0];
}
function sight(scene,h,p,yaw,pitch,side=0){
  const from=V(p.x+side*Math.cos(yaw),eye(p,h),p.z+side*Math.sin(yaw));
  const to=from.clone().addScaledVector(V(Math.sin(yaw),Math.tan(pitch),-Math.cos(yaw)),41);
  const hit=cast(scene,from,to);
  assert.ok(!hit,'opaque obstruction '+hit?.object.name+' at '+hit?.point.toArray());
}
for(const compact of [true,false])test('Actual scene and both eyes, '+(compact?'compact':'detail'),()=>{
  const model=new Riviera24({compact}),h=create();
  const {group}=model;
  let bytes=0,maxTris=0,maxDraws=0;
  const maps=new Set();
  group.traverse(m=>{
    if(!m.isMesh)return;
    const n=m.geometry.attributes.position.count;
    assert.ok(m.geometry.index?.array.every(i=>i>=0&&i<n));
    bytes+=m.geometry.index.array.byteLength;
    for(const a of Object.values(m.geometry.attributes)){
      assert.equal(a.count,n,m.name);assert.ok(a.array.every(Number.isFinite),m.name);
      bytes+=a.array.byteLength;
    }
    if(m.material.map)maps.add(m.material.map);
    for(const u of Object.values(m.material.uniforms??{}))if(u.value.isTexture)maps.add(u.value);
  });
  assert.ok(maps.size>=5);
  for(const level of Object.keys(levels24)){
    const h=create(level);model.update(h,0);
    const active=meshes(group);
    const triangles=active.reduce((sum,o)=>sum+o.geometry.index.count/3,0);
    maxTris=Math.max(triangles,maxTris);maxDraws=Math.max(maxDraws,active.length);
    assert.equal(model.rooms[level].visible,true);
    for(const key of Object.keys(levels24))if(key!==level)assert.equal(model.rooms[key].visible,false);
    const p={...stations.lift,y:levels24[level]};
    for(const s of [-.033,.033]){
      const x=p.x+s,y=eye(p,h),z=p.z;
      const jamb=cast(model,V(x,y,z),V(x,y,6.71));
      assert.ok(!jamb,'open door '+jamb?.object.name);
      const rear=cast(model,V(x,y,z),V(x,y,20));
      assert.ok(!rear,'rear view '+rear?.object.name);
    }
    const floor=cast(model,V(p.x,p.y+.15,p.z),V(p.x,p.y-.2,p.z));
    assert.ok(floor&&Math.abs(floor.point.y-p.y)<.044);
    if(level==='suite'){
      for(const s of [-.033,.033])sight(model,h,stations.window,.48,.17,s);
      const on=model.suiteMats.bright.color.r;
      assert.ok(act(h,'lights',stations.lamp));model.update(h,4);
      assert.ok(model.suiteMats.bright.color.r<on*.5);
    }
    if(level==='roof'){
      for(const s of [-.033,.033])for(const yaw of [.02,.146,.25,1.57]){
        sight(model,h,stations.pool,yaw,.165,s);
        sight(model,h,stations.pool,yaw,.295,s);
      }
      // In the Sky walkthrough this corner used to clip the tip of the
      // teal umbrella and make it appear detached from its mast.
      const yaw=1.581,pitch=.595,half=Math.tan(43*Math.PI/180);
      const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,-yaw,0,'YXZ'));
      for(const side of [-.033,.033])for(const x of [.935,.975,.995]){
        const from=V(side,0,0).applyQuaternion(q).add(V(-1.607,72.104,-7.834));
        const d=V(x*half,-.542*half,-1).applyQuaternion(q);
        const snag=cast(model,from,from.clone().addScaledVector(d,25));
        assert.ok(!snag,'cropped canopy '+snag?.object.name+' at '+snag?.point.toArray());
      }
      for(const x of [pool24.left,pool24.right])for(const y of [71.44,71.113,70.786,70.459]){
        const hit=cast(model,V(2,y,-9),V(x+Math.sign(x),y,-9));
        assert.ok(hit&&Math.abs(hit.point.x-x)<.002,'protruding wall stripe at '+[x,y]);
      }
    }
  }
  model.update(h,8.45);
  const water=group.getObjectByName('Riviera · moving water');
  const bed=group.getObjectByName('Riviera · pool mosaic');
  assert.ok((water.material.fragmentShader.match(/texture2D\(/g)??[]).length<=2);
  assert.ok((bed.material.fragmentShader.match(/texture2D\(/g)??[]).length<=1);
  assert.deepEqual(water.material.uniforms.edges24.value.toArray(),[pool24.left,pool24.far,pool24.right,pool24.lip]);
  assert.equal(water.material.depthWrite,false);
  assert.equal(water.material.uniforms.time24.value,8.45);
  assert.equal(water.material.uniforms.time24,bed.material.uniforms.time24);
  model.update(h,9.5,stations.pool);
  const wake=water.material.uniforms.swimmer24.value;
  assert.deepEqual(wake.toArray(),[stations.pool.x,stations.pool.z,1]);
  model.update(h,9.5,stations.roof);assert.equal(wake.z,0);
  const y=water.geometry.attributes.position.getY(0)+model.rooms.roof.position.y;
  assert.ok(Math.abs(y-pool24.water)<.0001);
  assert.ok(eye(stations.pool,h,.72)>y+.179);
  const bottom=cast(model,V(3,72.2,-8),V(3,69,-8));
  assert.ok(bottom&&Math.abs(bottom.point.y-pool24.bottom)<.002);
  const p={...stations.lift};assert.ok(act(h,'lobby',p));
  step(h,ride(h).duration/2,p);model.update(h,10);
  const door=cast(model,V(p.x,p.y+1.61,p.z),V(p.x,p.y+1.61,6.554));
  assert.ok(door?.object.name.includes('sliding leaf'),'no closed gate '+door?.object.name);
  const car=group.getObjectByName('Riviera · panoramic lift');
  assert.ok(Math.abs(car.position.y-p.y)<.000001);
  const count=meshes(group).length;
  // Sample the passing cornices from inside the moving car. A tower
  // projection through the sliding leaves is a real immersion fault.
  const trip=create('roof'),r={...stations.lift};
  act(trip,'lobby',r);
  for(let k=0;k<38;k++){
    step(trip,k===0?1:.405,r);
    if(ride(trip).gate>.001)continue;
    model.update(trip,trip.elapsed);
    const x=r.x+(k%3-1)*.638;
    const hit=cast(model,V(x,r.y+1.61,r.z),V(x,r.y+1.61,7.66));
    assert.ok(hit?.object.name.includes('sliding leaf'),'car obstruction '+hit?.object.name+' at '+r.y);
  }
  console.log({compact,maxTris,maxDraws,rideObjects:count,bytes,
    textureBytes:[...maps].reduce((s,t)=>s+t.image.data.byteLength,0)});
  assert.ok(maxDraws<=22&&maxTris<52000&&count<=30);
  const scene=new T.Scene();scene.add(group);
  let disposed=0;
  for(const m of maps)m.addEventListener('dispose',()=>disposed++);
  model.dispose();model.dispose();assert.equal(disposed,maps.size);
  assert.ok(!group.parent&&group.children.length===0);
});
