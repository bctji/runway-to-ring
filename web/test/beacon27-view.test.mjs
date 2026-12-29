// Real skin, plume volumes and water materials. Transform and per-eye
// depth checks use a CPU renderer probe, not a browser or GPU. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import * as T from 'three';
import {Beacon27} from '../src/beacon27.js';
import {vapor27,valleyLight27} from '../src/beacon27-view.js';
import {Craft} from '../src/craft.js';
import {CRAFT_OUT} from '../src/craft-motion.js';
import {CraftDepth} from '../src/fx-volume.js';
import {Plumes} from '../src/fx-plume.js';
import {water24} from '../src/riviera24-water.js';
import {District24} from '../src/district24.js';
import {frame24} from '../src/district24-horizon.js';
import {SCENE} from '../src/scenes-cards.js';
import {sub,length} from '../src/frames.js';
import {viewAxes} from '../src/walk-math.js';
import {start,vessel} from './city-guard-flight.mjs';

const core=await vessel(process.env.ORBIT_CORE||fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url)));
core.addBlock('craft','_oc_craft_out','_oc_craft_out_len',CRAFT_OUT);
const area=new District24();area.goto('pool');
const frame=frame24('riviera'),ear=area.view,eye=new T.Vector3(ear.x,ear.y,ear.z);
const obs={frame,ear,heading:ear.yaw,pitch:ear.pitch};
const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,`${a} vs ${b} ±${e}`);
const same=(a,b,e)=>near(length(sub(a,b)),0,e);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),depth=new CraftDepth();
const craft=new Craft({craft:{detail:1},anisotropy:1,shadowMap:0});
const plumes=new Plumes(8,depth),calls=[];
depth.draw=(renderer,subject,cam,w,h,vp)=>calls.push({subject,cam,w,h,vp});
const roof=new T.Group(),water=water24(roof,{compact:true});
const surface=roof.children.find(m=>m.material.defines?.FREE_SURFACE);
const standard=surface.material;
const hotel={rooms:{roof}},ring={spin:new T.Group(),daylight:1,
  open:{skyline:new T.Texture(),sites24:{stations:[{id:'riviera',detail:{hotel}}]}}};
const ctx={core,craft,ring,xr:{active:false},renderer:{domElement:{width:1280,height:720},getPixelRatio:()=>1},
  fx:{depth,eyeDepth:false}};
const district={city:scene,frame,sun:new T.Vector3(-.4,.5,.63).normalize(),dark:false,
  v:{plumes,camera},vapor:{root:{visible:true}}};
scene.add(craft.group,plumes.mesh,ring.spin);
test.after(()=>{
  water.dispose();depth.dispose();craft.dispose();plumes.dispose();
  for(const child of roof.children){child.material.dispose();child.geometry.dispose()}
  ring.open.skyline.dispose();
});

test('same skin and equipment in site axes with wave reflections and live depth',()=>{
  start(core,SCENE.approach);core.equip(1);core.step(1);
  const live=new Beacon27(ctx);live.frame(0,obs);
  const hash=core.hash(),previous=structuredClone(ear),lens=camera.projectionMatrix.clone();
  const p=live.pose;
  assert.ok(live.track.visible&&live.draw(district,eye,1));
  assert.equal(craft.group.parent,scene);
  assert.ok(craft.group.visible&&craft.glass.visible&&!district.vapor.root.visible);
  same(craft.group.position.toArray(),frame.local(sub(p.at,frame.ring(ear))));
  for(const [axis,v] of [[[1,0,0],p.fwd],[[0,1,0],p.up],[[0,0,1],p.right]]){
    same(new T.Vector3(...axis).applyQuaternion(craft.group.quaternion).toArray(),frame.local(v));
  }
  assert.ok(craft.state.legs?.length===3);
  assert.deepEqual(craft.state.legs,core.systems.legs);
  near(craft.state.swivel,core.deck.nozzle*Math.PI/180);
  near(craft.state.lever,core.s.throttle);
  assert.equal(craft.uniforms.uCityLine.value,ring.open.skyline);
  same(new T.Vector3(1,0,0).applyMatrix3(craft.uniforms.uToRing.value).toArray(),frame.X);
  same(new T.Vector3(0,1,0).applyMatrix3(craft.uniforms.uToRing.value).toArray(),frame.Y);
  assert.ok(plumes.mesh.visible&&live.visual.mist.mesh.visible);
  assert.ok(vapor27(core,p)&&!vapor27(core,{...p,inAir:false})&&!vapor27(core,{...p,onDeck:true}));
  same(plumes.mesh.position.toArray(),craft.group.position.toArray());
  near(plumes.uniforms.uClock.value,core.s.t%1000);
  const sample=calls.at(-1);
  assert.equal(sample.subject,craft);assert.equal(sample.cam,camera);
  assert.deepEqual([sample.w,sample.h],[1280,720]);
  assert.notEqual(surface.material,standard);
  const u=surface.material.uniforms;
  assert.equal(u.ripple24,standard.uniforms.ripple24);
  assert.equal(u.outline27.value,craft.contact.material.uniforms.uPlan.value);
  assert.ok(u.target27.value.w>0&&u.outlet27.value.w>0);
  const [x,h,z]=frame.point(p.at);
  same(u.target27.value.toArray().slice(0,3),[x,h-72,z]);
  assert.equal(core.hash(),hash);
  assert.deepEqual(ear,previous);assert.ok(camera.projectionMatrix.equals(lens));
  const count=calls.length,position=craft.group.position.clone();
  ctx.xr.active=true;
  live.frame(0,{...obs,ear:{...ear,x:ear.x+.18}});
  live.draw(district,eye,100);
  assert.ok(position.equals(craft.group.position),'camera base and head movement cannot both offset the hull');
  near(live.track.local[0]+.18,position.x);
  assert.equal(calls.length,count);assert.ok(ctx.fx.eyeDepth);
  live.frame(0,{...obs,ear:{x:0,y:410,z:0}});
  assert.ok(!live.sound.voices.length);
  live.dispose();
  assert.equal(surface.material,standard);
  ctx.xr.active=false;
});

test('walk uses both real eye lenses, and hands the mesh back when the native walker sees a parked craft',()=>{
  start(core,SCENE.approach);core.step(1);
  const live=new Beacon27(ctx),head=frame.ring(ear),a=viewAxes(Math.atan2(head[0],head[2]),0,.35);
  const view={eye:head,fwd:a.fwd,lean:a.up};
  const stage={scene:new T.Scene(),sun:new T.DirectionalLight(),sky:new T.HemisphereLight(),castInto(){}};
  const o={craft:0},v={stage,core:{o},world:{sky:{lit:true}},sun:frame.vector(district.sun),cam:camera};
  ctx.xr.foot={};live.walk(0,view);
  assert.ok(live.drawWalk(ctx,v,view));
  same(craft.group.position.toArray(),live.pose.at);
  const count=calls.length;
  for(const x of [0,801])live.beforeWalk(ctx.renderer,camera,{x,y:0,width:801,height:766});
  assert.deepEqual(calls.slice(count).map(k=>k.vp.x),[0,801]);
  const parked=new T.Vector3(6,8,16);craft.group.position.copy(parked);o.craft=1;
  craft.uniforms.uInspection26.value.w=1;
  assert.equal(live.drawWalk(ctx,v,view),false);
  live.beforeWalk(ctx.renderer,camera,{x:0,y:0,width:400,height:300});
  assert.equal(calls.length,count+2);
  assert.equal(craft.uniforms.uInspection26.value.w,1);
  assert.ok(craft.group.position.equals(parked));
  assert.equal(o.craft,1);assert.ok(!live.visual.plumes.mesh.visible);
  live.dispose();delete ctx.xr.foot;
});

test('wash uses measured strikes at ground level, one particle batch per clock tick',()=>{
  start(core,SCENE.approach);core.surface17=true;core.enableSurface17();
  core.step(2920);
  const live=new Beacon27(ctx);
  for(let i=0;i<215;i++){core.step(1);live.step()}
  live.frame(.02,obs);
  assert.ok(live.track.visible&&live.pose.height<15&&core.ground17.jets.some(j=>j.on&&j.wash>=22));
  const hash=core.hash();live.draw(district,eye,0);
  const pool=live.visual.wash.pool;
  assert.ok(pool.mesh.visible&&pool.ends>live.at);
  same(pool.uniforms.uUp.value.toArray(),frame.local(live.pose.vertical));
  const next=pool.next;
  live.draw(district,eye,1);
  assert.equal(pool.next,next);
  assert.equal(core.hash(),hash);
  live.dispose();
  assert.equal(pool.mesh.parent,null);
});

test('under-wing fill follows the projected sunlit land and returns to the flight deck at low altitude',()=>{
  const base=Object.freeze([.13,.15,.19]),q={height:165,vertical:[-1,0,0],at:[4835,180,0]};
  const angle=.42,day=[-Math.cos(angle),-Math.sin(angle),0];
  const reflected=valleyLight27(q,day,true,null,base);
  assert.ok(reflected.every((x,i)=>x>base[i]+.5&&x<3.2));
  assert.deepEqual(valleyLight27(q,day,false,null,base),base);
  assert.deepEqual(valleyLight27({...q,height:4},day,true,null,base),base);
  assert.deepEqual(valleyLight27({...q,height:570},day,true,null,base),base);
  const opposition=valleyLight27(q,[1,0,0],true,null,base);
  assert.deepEqual(opposition,base);
});
