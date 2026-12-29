// Verify the production property, including the single moving door and
// glass lift. Browser shaders and stereo readback are separate checks. MIT.
import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Property24} from '../src/property24.js';
import {SiteViews24} from '../src/site24.js';
import {openLight} from '../src/ring-light.js';
import {OpenRing} from '../src/ring-open.js';
import {District24} from '../src/district24.js';
import {court24Ground,home24,post24,offset24,paths24,trees24} from '../src/court24-plan.js';
import {desktop24,createHouse24,stepHouse24} from '../src/house24.js';
import {levels24,pool24 as P,elevator24 as E,createRiviera24,rideRiviera24} from '../src/riviera24-plan.js';

const V=(...v)=>new T.Vector3(...v);
const detail=(p,s)=>p.detail.batches.find(b=>b.mesh.name.includes(s));
const near=(x,y,e=1e-5)=>assert(Math.abs(x-y)<e,x+' vs '+y);
const local=(x,y,z)=>{const [u,v]=offset24(home24,x,z);return V(u,y,v)};
const features=p=>new Set(p.detail.batches.map(b=>b.mesh));
const count=p=>p.detail.batches.reduce((n,b)=>{
  if(!b.mesh.layers.mask)return n;
  let indices=0;
  for(const band of b.bands){
    if(band.width*b.params.z<=.44)break;
    indices=band.count;
  }
  return n+indices/3;
},0);
function ray(frame,start,end,items){
  const p=V(...start).applyMatrix4(frame.matrixWorld),q=V(...end).applyMatrix4(frame.matrixWorld);
  const r=new T.Raycaster(p,q.clone().sub(p).normalize(),0,p.distanceTo(q));
  return r.intersectObjects([...items],false)[0];
}
function statics(p){
  const keep=[],fresh=features(p);
  p.group.traverse(m=>{
    if(!m.geometry||fresh.has(m))return;
    keep.push([m,m.geometry,m.material,m.geometry.index?.count,m.layers.mask,m.visible,m.parent]);
  });
  return keep;
}
function unchanged(items){
  for(const [m,g,mat,n,mask,visible,parent] of items){
    assert.equal(m.geometry,g);assert.equal(m.material,mat);
    assert.equal(g.index?.count,n);assert.equal(m.parent,parent);
    assert.equal(m.layers.mask,mask);assert.equal(m.visible,visible);
  }
}
const home=new Property24('homestead',true),hotel=new Property24('riviera',true);
after(()=>{home.dispose();hotel.dispose()});

for(const compact of [true,false])for(const id of ['homestead','riviera']){
  test('A continuous approach keeps all original geometry and adds bounded opaque fittings · '+id+' · '+(compact?'low':'high'),()=>{
    const house=id==='homestead',p=compact?(house?home:hotel):new Property24(id,compact);
    const a=p.detail,orig=statics(p),batches=a.batches;
    const used=new Map();
    let bytes=0,triangles=0;
    for(const b of batches){
      const {geometry:g,material:m}=b.mesh;
      assert(!m.transparent&&m.depthWrite&&m.depthTest&&m.userData.must);
      assert(p.materials.has(m));
      assert(g.attributes.finish26.normalized&&g.attributes.finish26.itemSize===4);
      assert(g.boundingSphere.radius>0&&!g.boundingBox.isEmpty());
      for(const value of Object.values(g.attributes)){
        bytes+=value.array.byteLength;
        assert.equal(value.count,g.attributes.position.count,b.mesh.name);
        assert(value.array.every(Number.isFinite),b.mesh.name);
      }
      assert(g.index.array.every(k=>k<g.attributes.position.count));
      assert(g.attributes.finish26.array.every(x=>Math.abs(x)<32767),'unclipped centreline offsets');
      // Every triangle keeps one coverage throughout a transition.
      // Nothing moves until its maximum transverse displacement fits
      // within a pixel. The wind shares that same gate.
      const offsets=g.attributes.finish26,widths=g.attributes.width26;
      let last=Infinity;
      for(let j=0;j<g.index.count;j+=3){
        const i=g.index.getX(j),r=widths.getX(i);
        assert(r<=last&&r>0);last=r;
        assert.equal(widths.getX(g.index.getX(j+1)),r);
        assert.equal(widths.getX(g.index.getX(j+2)),r);
      }
      for(let i=0;i<widths.count;i++){
        const available=widths.getX(i)/2000+.00003;
        assert(Math.hypot(offsets.getX(i),offsets.getY(i),offsets.getZ(i))<=available);
        assert(Math.abs(offsets.getW(i))<=available);
      }
      bytes+=g.index.array.byteLength;triangles+=g.index.count/3;
      if(!compact)for(const x of [m,g]){
        used.set(x,0);x.addEventListener('dispose',()=>used.set(x,used.get(x)+1));
      }
    }
    assert.equal(triangles,a.stats.total);assert.equal(a.stats.groups,batches.length);
    assert(bytes<(compact?2200000:2850000)&&triangles<(compact?38000:48500));
    const pose=house?local(-3.76,1.6,5.2):V(-4,73.6,1.8);
    const focus=detail(p,house?'Bicycle':'rail shoes');
    let prev=-Infinity,cost=0,maxDraws=0;
    const evidence=[];
    for(let i=0;i<=300;i++){
      const d=1024*(1-i/300)**3,eye=pose.clone();eye.y+=d;
      const s=a.update(eye,543.25,920);
      assert(focus.params.x>=prev);prev=focus.params.x;
      assert.equal(s.draws,batches.filter(b=>b.mesh.layers.mask).length);
      if(i===0)assert.equal(s.draws,0);
      if(i%75===0)evidence.push([Math.round(d*100)/100,s.draws,s.triangles,count(p)]);
      const triangles=batches.reduce((n,b)=>n+b.mesh.geometry.drawRange.count/3,0);
      assert.equal(s.triangles,triangles);
      assert(count(p)<=triangles);
      cost=Math.max(s.triangles,cost);maxDraws=Math.max(s.draws,maxDraws);
    }
    assert(cost<(compact?30000:39000)&&maxDraws<(compact?28:40));
    assert.equal(focus.params.x,1);assert(count(p)>3500);
    unchanged(orig);
    a.update([0,0,1e5],0);
    assert.equal(a.stats.triangles,0);unchanged(orig);
    console.log({id,compact,triangles,bytes,additionalHeight_draws_submitted_resolving:evidence});
    if(!compact){
      const {sample,bindings}=a.surfaces;
      const original=[...bindings.entries()];
      let retired=0;
      sample.addEventListener('dispose',()=>retired++);
      p.dispose();p.dispose();
      assert([...used.values()].every(n=>n===1));
      assert.equal(retired,1);assert.equal(bindings.size,0);
      for(const [m,{old}] of original){
        assert.equal(m.onBeforeCompile,old.onBeforeCompile);
        assert.equal(m.customProgramCacheKey,old.customProgramCacheKey);
      }
    }
  });
}

test('The real door carries its trim through the hinge, leaves the opening clear and keeps PC corner sightlines',()=>{
  const h=createHouse24(),a=home.detail;
  const door=home.house.group.getObjectByName('front · raised panels');
  const hardware=detail(home,'Front leaf');
  assert.equal(hardware.mesh.parent,door);
  const eye=local(-.54,1.9,1.23);
  h.doors.front=true;
  const old=door.quaternion.clone();
  for(let i=0;i<31;i++){
    stepHouse24(h,.06);
    home.house.update(h);
    a.update(eye,100,.7e3);home.group.updateMatrixWorld(true);
    assert(hardware.params.x===1);
    near(hardware.eye.distanceTo(door.worldToLocal(eye.clone())),0);
  }
  assert(door.quaternion.angleTo(old)>1.37);
  const f=features(home);
  for(const x of [-.81,-.54,-.27])for(const y of [.6,1.5,2.21]){
    assert.equal(ray(home.house.group,[x,y,.83],[x,y,-.7],f),undefined);
  }
  const {x,y,z,seat}=desktop24;
  a.update(local(seat.x,seat.y,seat.z),102,920);
  assert.equal(detail(home,'Study').params.x,1);
  for(const s of [-.033,.033])for(const dx of [-.159,.159])for(const dy of [-.113,.113]){
    const hit=ray(home.house.group,[seat.x+s,seat.y,seat.z],[x+dx,y+dy,z],f);
    assert(!hit,'screen obstructed by '+hit?.object.name);
  }
  home.house.update(createHouse24());home.group.updateMatrixWorld(true);
});

test('Mailbox, bike and pavement draws use the surveyed anchors and the lowered apron',()=>{
  const a=home.detail;
  const m=detail(home,'Mailbox').mesh.geometry.boundingBox;
  near(m.getCenter(V()).x,post24.x,.032);near(m.getCenter(V()).z,post24.z,.065);
  const bike=detail(home,'Bicycle').mesh.geometry.boundingBox;
  near(bike.getCenter(V()).x,-3.76,.013);near(bike.getCenter(V()).z,4.08,.091);
  const ramp=detail(home,'Walk and apron').mesh.geometry.attributes.position;
  let low=0,high=0;
  for(let i=0;i<ramp.count;i++){
    const x=ramp.getX(i),y=ramp.getY(i),z=ramp.getZ(i);
    const delta=y-court24Ground(x,z);
    assert(delta>=0&&delta<.006,'outside close surface '+[x,y,z,delta]);
    if(y<0)low++;if(y>.032)high++;
  }
  assert(paths24[0].drive&&low>10&&high>10);
  a.update([post24.x,1.54,post24.z+1.34],888);
  assert.equal(detail(home,'Mailbox').params.x,1);
});

test('The same lift rail, panels and button trim stay in register between floors and clear both eyes',()=>{
  const h=createRiviera24('lobby'),a=hotel.detail;
  h.target='roof';const t=rideRiviera24(h).duration;
  const cabin=hotel.group.getObjectByName('Riviera · panoramic lift');
  const part=detail(hotel,'Cabin');
  assert.equal(part.mesh.parent,cabin);
  for(let j=0;j<=36;j++){
    h.elapsed=t*j/36;
    const {y}=rideRiviera24(h);
    hotel.hotel.update(h,600+h.elapsed);
    a.update([E.x,y+1.61,9.32],600+h.elapsed,920);
    hotel.group.updateMatrixWorld(true);
    assert.equal(part.params.x,1);near(part.eye.y,1.61);near(cabin.position.y,y);
    for(const side of [-.033,.033]){
      const x=E.x+side;
      for(const z of [7.51,11.61]){
        const hit=ray(cabin,[x,1.61,9.32],[x,1.61,z],features(hotel));
        assert(!hit,'blocked by '+hit?.object.name);
      }
    }
  }
  const room=hotel.hotel.rooms.roof;
  for(const x of [0,3.86,8]){
    a.update([x,levels24.roof+.3,-4],701);
    for(const z of [P.lip-.1,-4.27,-7.115,-9.45]){
      assert.equal(ray(room,[x,.087,z],[x,-2.19,z],features(hotel)),undefined);
    }
  }
});

test('Width closes smoothly before the two scheduling thresholds with the same weight on return',()=>{
  const a=home.detail,b=detail(home,'Mailbox');
  const box=b.mesh.geometry.boundingBox;
  const set=(px,focal=650)=>{
    const eye=box.getCenter(V());eye.y=box.max.y+b.width*650/px;
    a.update(eye,432,focal);
    return [b.active,b.params.x];
  };
  assert.deepEqual(set(.24),[false,0]);
  assert.deepEqual(set(.4),[false,0]);
  assert.deepEqual(set(.43),[true,0]);
  assert.deepEqual(set(.4),[true,0]);
  assert.deepEqual(set(.32),[false,0]);
  let lo=0;
  for(let j=0;j<=100;j++){
    const [active,k]=set(.44+.0056*j);
    assert(active&&k>=lo&&k-lo<.016);
    lo=k;
  }
  near(lo,1);
  const x=set(.687)[1];assert(x>.2&&x<.8);
  assert.equal(set(2)[1],1);assert.equal(set(.687)[1],x);
  assert(set(.687,560)[1]<x);
  a.update([NaN,4,5],Infinity);assert.equal(a.stats.draws,0);
});

test('Near surface finishes share the real material, unbiased mipmaps and property-local centre',()=>{
  for(const p of [home,hotel]){
    const {sample,bindings}=p.detail.surfaces;
    const {width:w,height:h,data}=sample.image;
    assert.equal(data.byteLength,65536);assert(sample.generateMipmaps);
    assert.equal(sample.colorSpace,T.NoColorSpace);
    assert.equal(sample.minFilter,T.LinearMipmapLinearFilter);
    assert.equal(sample.wrapS,T.RepeatWrapping);assert.equal(sample.wrapT,T.RepeatWrapping);
    assert.equal(bindings.size,p===home?6:5);
    for(let i=0;i<4;i++){
      let q=0,energy=0;
      for(let j=i;j<data.length;j+=4){q+=data[j];energy+=(data[j]-127.5)**2}
      assert.equal(q/(w*h),127.5);assert(energy>w*h*100);
    }
    const focus=p===home?local(-5.9,4.72,-.81):V(5,59.28,-.1);
    p.detail.update(focus,420.75,650);
    p.group.updateMatrixWorld(true);
    for(const [m,{uniforms}] of bindings){
      const shader=m.isShaderMaterial?m:m.isMeshLambertMaterial?T.ShaderLib.lambert:T.ShaderLib.standard;
      const packet={vertexShader:shader.vertexShader,fragmentShader:shader.fragmentShader,uniforms:{}};
      const map=m.map;
      m.onBeforeCompile(packet);
      const mesh=p.group.getObjectByProperty('material',m);
      assert.equal(m.map,map);assert(mesh);
      assert.equal(packet.uniforms.fabric26.value,sample);
      near(uniforms.pupil26.value.distanceTo(mesh.parent.worldToLocal(focus.clone())),0);
      assert.match(packet.fragmentShader,/if\(d2>=36\.\)return 1\.;/);
      assert.match(packet.fragmentShader,/textureGrad\(fabric26/);
      assert(m.customProgramCacheKey().includes('|fabric26-v1'));
      if(m.isShaderMaterial)assert.match(packet.fragmentShader,/cloth26=tag==2\./);
      else{
        assert.match(packet.fragmentShader,/#include <map_fragment>/);
        assert.match(packet.fragmentShader,/siteSun24/);
        assert.match(packet.vertexShader,/point26=position/);
      }
    }
  }
});

test('The site sun, domestic lamps, suite switch and same-clock breeze reach exactly the extra surfaces',()=>{
  const {detail:a}=home;
  const camera=new T.PerspectiveCamera();camera.updateMatrixWorld(true);
  const sun=V(.2,.95,.61).normalize();
  home.lights.update(sun);a.update(local(-2,1.63,4),654.32);
  let wind=0,inside=0;
  for(const {mesh,params} of a.batches){
    const m=mesh.material;
    if(m.isShaderMaterial){
      assert.equal(m.uniforms.lamps24,home.house.materials.lamps);
      assert.equal(m.uniforms.day24,home.house.materials.day);
      assert.equal(m.uniforms.close26.value,params);
      assert.match(m.vertexShader,/vec4\(finishPoint26\(position\),1\.\)/);
      inside++;continue;
    }
    const lib=m.isMeshLambertMaterial?T.ShaderLib.lambert:T.ShaderLib.phong;
    const shader={uniforms:{},vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader};
    m.onBeforeCompile(shader);
    assert.equal(shader.uniforms.close26.value,params);
    assert.match(shader.vertexShader,/vec3 transformed = finishPoint26\(position\)/);
    assert.match(shader.fragmentShader,/siteSun24/);
    const pair=params.clone();
    for(const dx of [-.033,.033]){
      camera.position.x=dx;camera.updateMatrixWorld(true);
      m.onBeforeRender(null,null,camera,mesh.geometry,mesh,null);
      assert(params.equals(pair),'per-eye changes to detail');
    }
    if(m.defines?.BREEZE26){
      const data=mesh.geometry.attributes.finish26;
      assert(data.array.some((x,j)=>j%4===3&&x>0));
      wind++;
    }
  }
  assert(wind>=5&&inside>=4);
  const oak=detail(home,'Bark and sprigs');
  const t=oak.params.y;
  a.update([trees24[0][0],1.66,trees24[0][1]+1.8],655.32);
  assert.notEqual(oak.params.y,t);
  assert.equal(oak.params.x,1);
  a.update(local(-2,1.63,4),654.32);
  assert.equal(oak.params.y,t);
  const suite=detail(hotel,'embroidery');
  const h=createRiviera24('suite');
  for(const lights of [true,false]){
    h.lights=lights;hotel.hotel.update(h,83);hotel.detail.update([-2.3,59,-5],83);
    assert(suite.mesh.material.color.equals(hotel.hotel.suiteMats.metal.color));
  }
});

test('Ring flight, ground visit and return choose the same fine geometry and phase at the same eye',()=>{
  const light=openLight(),sites=new SiteViews24(0,light),area=new District24(),parent=new T.Group();
  sites.ppr=720;sites.area=area;
  try{
    for(const s of sites.stations){
      const id=s.id,house=id==='homestead';
      area.s.location=id;
      const pose=house?local(-3.76,0,5.21):V(-4,72,1.73);
      Object.assign(area.s.p,{x:pose.x,y:pose.y,z:pose.z});
      const p=area.view,root=V(p.x,p.y,p.z).applyMatrix3(s.basis).add(s.anchor);
      sites.refresh(root,521);
      const property=s.detail,a=property.detail;
      const check=a.batches.map(({mesh,params})=>[mesh,mesh.geometry,params.clone(),mesh.layers.mask,mesh.geometry.drawRange.count]);
      const same=()=>{
        for(const [j,b] of a.batches.entries()){
          const [mesh,g,v,mask,n]=check[j];
          assert.equal(mesh,b.mesh);assert.equal(mesh.geometry,g);
          near(b.params.distanceTo(v),0,1e-8);assert.equal(mask,b.mesh.layers.mask);
          assert.equal(b.mesh.geometry.drawRange.count,n);
        }
      };
      assert(a.stats.draws>0);
      assert.equal(sites.borrow(id,parent,area,521,{sun:V(0,1,0)},0,true),property);
      same();sites.returnVisit();
      sites.ownership26(root.toArray());
      assert.deepEqual(light.uVisit24.value.toArray(),house?[1,0]:[0,1]);
      sites.refresh(root,521);same();
      assert.equal(property.group.parent,s.root);
      // Exercise the OpenRing render hook directly. The shader eye is
      // asymmetric, yet both render slices of both eyes must schedule
      // the same indexed prefix, including under rotated scene parents.
      const group=new T.Group(),camera=new T.PerspectiveCamera(95,1.28,.05,16000);
      group.rotation.set(.39,-.712,.102);group.position.set(-4102,451,2909);
      group.add(sites.group);group.updateMatrixWorld(true);
      const center=root.clone().applyMatrix4(group.matrixWorld);
      const pass={refresh(){}};
      light.uTime.value=521;
      const open={group,camera,light,stereoCenter26:center,stereo26:true,
        eye:V(),ahead:V(),inverse:new T.Matrix4(),sites24:sites,
        trees:{...pass,close:{group:{visible:false}}},ground:pass,houses:pass,
        gardens:pass,ones:pass,life:pass,city:pass,gateway:pass,paths26:pass,line26:pass};
      for(const dx of [-.032,.032])for(const far of [true,false]){
        camera.position.copy(center);camera.position.x+=dx;
        camera.near=far?40:.05;camera.rotation.y=dx*.14;
        camera.updateMatrixWorld(true);
        OpenRing.prototype.see.call(open);
        near(open.eye.distanceTo(root),0,1e-8);
        near(light.uEye.value.distanceTo(root),.032,1e-8);
        same();
      }
      group.remove(sites.group);
    }
  }finally{sites.dispose()}
});
