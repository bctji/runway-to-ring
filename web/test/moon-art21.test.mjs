// Surface art promises. Test the installed meshes in metres, with no GPU,
// fake clock, storage, or browser. MIT.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MoonArt21} from '../src/moon-art21.js';
import {create21,action21,height21,sites21,step21,restore21,snapshot21} from '../src/moon21.js';
import {GEAR} from '../src/craft-shape.js';
import {practice21} from '../src/reference21.js';
import {atFilm21} from '../src/descent21.js';

const art=new MoonArt21();
after(()=>art.dispose());
const close=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b+' ± '+e);
const sun=[-.71,.52,-.48];
function render(s,options={}){
  const before=snapshot21(s);
  art.update(s,s.elapsed,{sun,...options});
  art.group.updateMatrixWorld(true);
  assert.deepEqual(s,before);
}
function locate(s,x,z){
  Object.assign(s,{x,z,y:height21(x,z,s.site)});
}
function siteTouch(x,z) {
  const ray=new THREE.Raycaster(new THREE.Vector3(x,600,z),new THREE.Vector3(0,-1,0));
  const surface=art.group.children.filter(mesh=>mesh.name.startsWith('Basin'));
  const hits=ray.intersectObjects(surface);
  assert.ok(hits.length,'a solid triangle at '+x+','+z);
  return hits[0].point.y;
}
function install(s,kind) {
  assert.ok(action21(s,kind),kind+' '+s.note);
  assert.ok(restore21(s),'valid physical placement');
  render(s);
}
test('Zero-One touches clear ground at its three gears, with a ladder, cache and projected shadow',()=>{
  const s=create21();
  render(s);
  const {cache,garage,ladder}=sites21(s.site);
  for(const {x,z} of GEAR)close(siteTouch(x,z),0);
  for(const [obj,p] of [[art.ladder,ladder],[art.pallet,garage],[art.cache.body,cache]]){
    close(obj.position.x,p.x);
    close(obj.position.z,p.z);
    close(obj.position.y,siteTouch(p.x,p.z));
  }
  assert.equal(art.pallet.visible,true);
  assert.equal(art.rover.body.visible,false);
  assert.equal(art.cache.bars.visible,false);
  assert.equal(art.dust.mesh.visible,false);
  const shadow=(x,z)=>art.shade.texture.image.data[
    Math.floor((x+22)*1024/52)+Math.floor((z+11)*1024/52)*1024];
  assert.equal(shadow(3,3),255);
  assert.equal(shadow(3,-9),0);
  const mask=art.shade.texture.version;
  render(s,{immersive:true,eye:[9.983,1.7,-7]});
  assert.equal(art.shade.texture.version,mask,'head movement does not redraw solar masks');
});
test('grids follow the observer across the site edge without moving the fixed contact datum',()=>{
  const s=create21(), found=[];
  for(const site of ['near','far']) {
    s.site=site;
    for(const [x,z] of [[10,-65],[80.753,-43.627],[411.42,-379.832],[-581.133,11.893]]){
      locate(s,x,z);
      render(s,{low:true});
      close(siteTouch(x,z),s.y,.01);
      for(const [u,v] of [[.342,-.52],[18,9.65],[-39.12,23.273],[318.9,-231.2]]){
        close(art.ground.y(x+u,z+v),siteTouch(x+u,z+v),.001);
      }
    }
    found.push(siteTouch(-581.133,11.893));
    let relief=0;
    for(let i=0;i<8;i++)relief=Math.max(relief,siteTouch(1670*Math.cos(i),1670*Math.sin(i)));
    assert.ok(relief>120,'a raised basin rim above the landing site');
  }
  assert.ok(Math.abs(found[0]-found[1])>1,'independent sites');
});
test('deployed equipment follows the accepted kit ledger, with no duplicates on return or rewind',()=>{
  const s=create21();
  locate(s,13,-9);
  install(s,'cache');
  assert.ok(art.cache.bars.visible);
  install(s,'rover');
  assert.ok(!art.pallet.visible&&art.rover.body.visible);
  const start=snapshot21(s);
  locate(s,22,-18);
  install(s,'sample');
  assert.ok(!art.samples[0].flag.visible&&art.samples[1].flag.visible);
  locate(s,10,-61);
  for(const id of ['science','solar','beacon','habitat'])install(s,id);
  assert.ok(!art.cache.bars.visible);
  const later=create21('near',s);
  render(later);
  for(const b of s.builds){
    const m=art.group.getObjectByName(b.id);
    assert.ok(m.visible);
    close(m.position.x,b.x);
    close(m.position.z,b.z);
    close(m.position.y,b.y);
    close(m.rotation.y,-b.yaw);
    close(m.scale.y,1);
  }
  render(start,{replay:true});
  assert.ok(art.structures.every(m=>!m.visible));
  assert.ok(art.ground.plots.every(p=>!p.w));
  assert.ok(art.samples.every(m=>m.flag.visible));
});
test('the driver clears the seat, the terrain supports each tyre and the treads follow signed travel',()=>{
  const s=create21();
  locate(s,13,-9);install(s,'cache');install(s,'rover');
  locate(s,10,-11);install(s,'rover');
  for(let i=0;i<100;i++)step21(s,{forward:1},.1);
  render(s,{immersive:true});
  const {body,wheels}=art.rover;
  const r=s.rover;
  close(body.position.y,r.y);
  assert.ok(r.travel>20);
  const box=new THREE.Box3().setFromObject(body);
  assert.ok(box.max.y<r.y+1.44);
  for(const tire of wheels){
    const p=tire.getWorldPosition(new THREE.Vector3());
    close(p.y-.4,height21(p.x,p.z,s.site),.018);
    close(tire.rotation.z,-r.travel/.4);
  }
  assert.ok(s.tracks.some(t=>t.id==='wheel'));
  assert.equal(art.prints.mesh.geometry.drawRange.count,6*s.tracks.length);
  const imprint=art.prints.mesh.geometry.attributes.position;
  for(let i=0;i<4*s.tracks.length;i+=17){
    close(imprint.getY(i)-.006,art.ground.y(imprint.getX(i),imprint.getZ(i)));
  }
});
test('the solar projection reaches every tyre contact at rest and through steering',()=>{
  const s=create21();
  locate(s,13,-9);install(s,'cache');install(s,'rover');
  const sample=(x,z)=>{
    const {width,height,data}=art.shade.vehicle.image;
    return data[Math.floor((x+3.1)*width/8)+Math.floor((z+3.2)*height/8)*width];
  };
  for(const yaw of [-Math.PI/2,-.72,.44,Math.PI/2,2.1]){
    s.rover.yaw=yaw;
    s.elapsed+=1.4;
    render(s);
    assert.equal(sample(-2.1,-2.1),0);
    for(const wheel of art.rover.wheels){
      const p=wheel.getWorldPosition(new THREE.Vector3());
      assert.equal(sample(p.x-s.rover.x,p.z-s.rover.z),255,'ground contact in the real footprint');
    }
    const version=art.shade.vehicle.version;
    render(s,{immersive:true,eye:[10.02,1.71,-11]});
    assert.equal(art.shade.vehicle.version,version,'stable between headset views');
  }
});
test('in the recorded descent the ladder and its shadow retract, then the parked model returns',()=>{
  const s=create21();
  const film=practice21.near.frames;
  render(s);
  const parked=art.shade.texture.image.data.slice();
  function flight(t){
    const p=atFilm21(film,t);
    render(s,{replay:true,ship:[p.x,p.y,0],pitch:p.pitch,nozzle:p.nozzle,plume:p.throttle});
    close(art.ground.aircraft.x,p.x);
    close(art.ground.aircraft.y,p.y);
    close(art.ground.aircraft.w,p.pitch);
  }
  flight(-1);
  assert.ok(!art.ladder.visible);
  assert.ok(art.shade.texture.image.data.some((v,i)=>v<parked[i]));
  const first=art.shade.texture.version;
  for(let i=1;i<=9;i++){
    step21(s,{},.1);
    flight(-1+i*.1);
  }
  assert.equal(art.shade.texture.version,first,'descent translates a stable static mask');
  assert.ok(art.dust.mesh.visible,'low plume mobilises grains');
  render(s);
  assert.ok(art.ladder.visible);
  assert.deepEqual(art.shade.texture.image.data,parked);
  for(let i=0;i<23;i++){
    step21(s,{},.1);
    render(s);
  }
  assert.ok(!art.dust.mesh.visible);
  assert.equal(s.tracks.length,0);
});
test('walking records boot prints, paused grains stay still and cut-off dust settles',()=>{
  const s=create21();
  render(s);
  const grains=art.dust.mesh;
  for(let i=0;i<13;i++){
    step21(s,{right:1},.1);
    render(s);
  }
  assert.ok(s.tracks.some(t=>t.id==='left')&&s.tracks.some(t=>t.id==='right'));
  assert.ok(grains.visible);
  const p=grains.geometry.attributes.position.array.slice();
  art.update(s,s.elapsed+7);
  assert.deepEqual(grains.geometry.attributes.position.array,p);
  for(let i=0;i<31;i++){
    step21(s,{},.1);
    render(s);
  }
  assert.ok(!grains.visible);
  const stop=restore21(s);
  assert.ok(stop);
  render(stop);
  assert.equal(art.prints.mesh.geometry.drawRange.count,6*s.tracks.length);
});
test('the entire site fits stable buffers, released once even for shared tyres',()=>{
  const s=create21();render(s);
  const buffers=new Set(),seen=new Map();
  let bytes=0,triangles=0,calls=0;
  art.group.traverse(m=>{
    if(!m.geometry)return;
    const g=m.geometry;
    triangles+=g.index?Math.min(g.index.count,g.drawRange.count)/3:0;
    calls++;
    if(!buffers.has(g)){
      buffers.add(g);
      for(const attr of Object.values(g.attributes)){
        assert.ok(attr.array.every(Number.isFinite),m.name);
        bytes+=attr.array.byteLength;
      }
      if(g.index)bytes+=g.index.array.byteLength;
    }
    for(const obj of [m.geometry,m.material,m.material?.map])if(obj&&!seen.has(obj)){
      seen.set(obj,0);
      obj.addEventListener('dispose',()=>seen.set(obj,seen.get(obj)+1));
    }
  });
  assert.ok(calls<=42&&bytes<3200000&&triangles<85000);
  locate(s,-473,50);
  render(s);
  art.group.traverse(m=>{if(m.geometry)assert.ok(buffers.has(m.geometry));});
  art.dispose();art.dispose();
  assert.equal(art.group.children.length,0);
  for(const n of seen.values())assert.equal(n,1);
});
