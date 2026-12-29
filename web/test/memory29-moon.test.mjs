// The camera, terrain, cabin, pilot and ship are the playable models.
// The draw sink records the scene graph without a browser or GPU. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Craft} from '../src/craft.js';
import {CraftDepth} from '../src/fx-volume.js';
import {captureMoon29,validMoon29,nowMoon29,MoonMemory29} from '../src/memory29-moon.js';
import {observerLens29,framing29} from '../src/memory29-moon-lens.js';
import {SurfaceView21} from '../src/surface-view21.js';
import {PilotView22} from '../src/pilot22-view.js';
import {LunarView19,lunarStars29} from '../src/lunar-view19.js';
import {sky} from '../src/sky.js';
import {Sites23,encode23,decode23,fresh23} from '../src/outpost-save23.js';
import {Station23,workshop23} from '../src/station23.js';
import {action21,step21} from '../src/moon21.js';
import {MoonPad21} from '../src/moon-ui21-controls.js';
import {Memories29} from '../src/memories29.js';
import {xrButtons} from '../src/xr-seat.js';
import {create22,step22} from '../src/pilot22.js';
import {practice21} from '../src/reference21.js';
import {planLunar19,startLunar19,advanceLunar19,readLunar19} from '../src/lunar19.js';

const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
const equalVec=(a,b)=>{assert.equal(a.length,b.length);a.forEach((x,i)=>near(x,b[i]))};
const step=(a,n,input={})=>{for(let i=0;i<n;i++)a.advance(input,.1)};
const use=(a,id)=>{if(!a.panel)assert(a.command('open'));assert(a.command(id))};
const clone=a=>JSON.parse(JSON.stringify(a));

function context(){
  const rows=new Map(),db={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)};
  const store=name=>new Sites23(()=>db,name);
  return {moon21:{trainingStore:store('practice'),workshopStore:store('workshop'),liveStore:store('flight')},
    core:{s:{t:36002,prop:27000}},camera:{aspect:16/9},rows,renderer:{domElement:{clientWidth:1600}},
    START:{lat:.7,lon:-1.3},moon19:{open:true},pilot22:{active:false}}
}
function rig(ctx){
  const scene=new T.Scene(),craft=new Craft(),depth=new CraftDepth(),calls=[];
  const earth={mesh:new T.Object3D(),time:80,ratio:1,adapt:.7,moon:1,
    update(camera,height,at,alt,sun,axes){this.read={at,alt,sun,axes}}};
  scene.add(earth.mesh,craft.group);
  craft.group.position.set(10,11,12);
  craft.group.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),.87);
  craft.group.visible=false;
  const initial=clone(craft.state),orientation=craft.group.quaternion.toArray();
  const renderer={domElement:{clientWidth:1600,width:1600,height:900},
    getPixelRatio:()=>1,clearDepth(){},clear(){},shadowMap:{autoUpdate:true},
    getRenderTarget(){return null},setRenderTarget(){},
    render(object,camera){
      if(!object.isScene)return;
      object.updateMatrixWorld(true);
      calls.push({name:object.name,q:camera.quaternion.toArray(),fov:camera.fov,projection:camera.projectionMatrix.toArray(),
        visible:earth.mesh.visible,ship:craft.group.visible,shipPos:craft.group.position.toArray()})
    }};
  Object.assign(ctx,{renderer,craft,earth,fx:{depth,eyeDepth:false},pipeline:{render:f=>f()},quality:{tier:'low',craft:{plumeSteps:8}}});
  function restored(){
    assert.equal(craft.group.parent,scene);assert.equal(earth.mesh.parent,scene);
    assert.equal(earth.time,80);assert.equal(earth.ratio,1);assert.equal(earth.moon,1);
    assert.equal(earth.mesh.visible,true);assert.equal(craft.group.visible,false);assert.equal(ctx.fx.eyeDepth,false);
    equalVec(orientation,craft.group.quaternion.toArray());equalVec(craft.group.position.toArray(),[10,11,12]);
    assert.deepEqual(clone(craft.state),initial)
  }
  return {calls,restored,close(){restored();craft.dispose();depth.dispose()}}
}
function field(ctx,site='near',workshop=false){
  const world=workshop?workshop23(site):fresh23(site);
  const station=new Station23(world),f=ctx.moon21,store=workshop?f.workshopStore:f.trainingStore;
  Object.assign(f,{active:true,practice:true,workshop,world,s:world.s,station,mission:practice21[site],
    film:practice21[site].frames,replayTime:null,lastInput:{lookYaw:.11,pitch:-.38},ui:{draw(){}}});
  assert.equal(store.read(site),null);assert(store.write(world));
  return f
}
function proof(ctx){
  const memory=captureMoon29(ctx);
  assert.ok(memory,'capture');assert(validMoon29(memory));assert(validMoon29(clone(memory)));
  assert.ok(Buffer.byteLength(JSON.stringify(memory))<=160*1024);
  return clone(memory)
}

for(const site of ['near','far']){
 test(site+' · crew watches the real ground before and after construction from one unchanged eye',()=>{
   const c=context(),f=field(c,site),gpu=rig(c);
   const shot=proof(c),saved=clone(shot);
   const live=new SurfaceView21(c);live.draw(f,f.lastInput,2,{});
   const original=gpu.calls.at(-1);
   assert.equal(original.visible,site==='near');
   live.dispose();gpu.restored();
   const building=workshop23(site);step(new Station23(building),30);
   assert(f.trainingStore.write(building));f.active=false;
   const before=clone([...c.rows]),stamp=clone(c.core.s);
   const epoch=f.trainingStore.known.get(site);
   assert(nowMoon29(c,shot));const v=new MoonMemory29(c,shot);gpu.restored();
   assert(v.draw(true,{},1000));
   equalVec(original.q,gpu.calls.at(-1).q);equalVec(original.projection,gpu.calls.at(-1).projection);
   equalVec(original.shipPos,gpu.calls.at(-1).shipPos);
   const mesh=v.view.art,anchor=mesh.group.position.toArray();
   assert(!mesh.rover.body.visible);assert(mesh.ladder.visible);assert.equal(mesh.ground.aircraftPresent.value,1);
   assert(v.draw(false,{},1020));assert(mesh.rover.body.visible);assert(v.view.outpost.house.cabin.visible);
   equalVec(anchor,mesh.group.position.toArray());equalVec(original.q,gpu.calls.at(-1).q);
   assert.equal(mesh.ground.aircraftPresent.value,0);assert(!mesh.ladder.visible);assert(!c.craft.group.visible);
   assert(v.draw(false,{yaw:1.1,pitch:.2},1040));const turned=gpu.calls.at(-1);
   assert.notDeepEqual(turned.q,original.q);
   assert(v.draw(true,{yaw:1.1,pitch:.2},1060));equalVec(turned.q,gpu.calls.at(-1).q);
   assert(!v.view.outpost.house);assert(!mesh.rover.body.visible);assert(mesh.pallet.visible);
   assert(v.draw(false,{},1080));assert(v.view.outpost.house);assert.equal(v.view.art,mesh);
   v.dispose();v.dispose();gpu.close();
   assert.equal(v.draw(true),false);assert.deepEqual(shot,saved);assert.deepEqual(c.core.s,stamp);
   assert.deepEqual([...c.rows],before);assert.equal(f.trainingStore.known.get(site),epoch);
   assert.equal(f.trainingStore.dirty.size,0);assert.equal(f.trainingStore.blocked.size,0)
 });
 test(site+' · interrupted lock, interior power, supplies and delivered cargo stay frozen in the plate',()=>{
   const c=context(),f=field(c,site,true),a=f.station;
   use(a,'commission');step(a,84);use(a,'enter');step(a,20);
   const lock=proof(c);assert.equal(lock.view,'lock');assert.equal(lock.scope,'workshop');
   step(a,52);use(a,'next');
   const shot=proof(c);assert.equal(shot.view,'cabin');
   const pose=a.location(),p=shot.lens.eye;
   equalVec(p,[pose.x,pose.y+1.55,pose.z]);
   use(a,'open');assert.equal(a.command('dispatch'),false);assert(a.command('dispatch'));
   step(a,90);const descending=proof(c);assert.equal(a.h.cargo.stage,'flight');
   step(a,230);assert.equal(a.h.cargo.stage,'landed');
   assert(a.command('open'));assert(!a.command('trip'));assert(a.command('trip'));assert(!a.h.powered);
   assert(f.workshopStore.write(f.world));f.active=false;
   const serialized=encode23(f.world),gpu=rig(c);
   const view=new MoonMemory29(c,descending);
   view.draw(true);
   const v=view.view,old=v.art.group.position.toArray(),eye=v.v.camera.quaternion.toArray();
   const room=v.outpost.house,carrier=v.outpost.bays[0].lander;
   assert(room.screen.mesh.visible);assert(carrier.last.flying);near(room.material.uniforms.lamp23.value,1);
   assert(v.outpost.bays[0].lander.last.y>0);
   view.draw(false);
   equalVec(old,v.art.group.position.toArray());equalVec(eye,v.v.camera.quaternion.toArray());
   assert.equal(v.outpost.house,room);assert.equal(v.outpost.bays[0].lander,carrier);
   assert(!room.screen.mesh.visible);assert(!carrier.last.flying);near(room.material.uniforms.lamp23.value,0);
   assert.notEqual(view.now.station.h,view.past.station.h);
   assert.equal(view.now.station.h.cargo.stage,'landed');
   view.draw(true);assert(room.screen.mesh.visible);near(room.material.uniforms.lamp23.value,1);
   view.dispose();gpu.close();
   assert.equal(encode23(f.world),serialized);assert.equal(encode23(f.workshopStore.peek(site)),serialized);
   assert.equal(decode23(shot.world,site).h.cargo.id,0);assert.equal(decode23(descending.world,site).h.cargo.stage,'flight')
 });
}

test('Rover glass stays at the exact local eye while the real rover continues across the site',()=>{
  const c=context(),f=field(c),a=f.station;
  a.s.yaw-=5*Math.PI/6;step(a,33,{forward:1});step(a,7);
  for(let i=0;i<3;i++)assert(action21(a.s,'use'));
  step(a,26,{forward:1});
  const s=a.s,shot=proof(c);assert.equal(shot.view,'rover');
  equalVec(shot.lens.eye,[s.x,s.y+1.5,s.z]);
  const old=clone(s.rover);step(a,30,{forward:1});assert(s.rover.travel>old.travel+10);
  assert(f.trainingStore.write(f.world));f.active=false;
  const gpu=rig(c),v=new MoonMemory29(c,shot);
  assert(v.draw(true));const art=v.view.art,eye=art.group.position.toArray();
  equalVec(art.rover.body.position.toArray(),[old.x,old.y,old.z]);
  const count=art.prints.mesh.geometry.drawRange.count;
  assert(v.draw(false));equalVec(eye,art.group.position.toArray());
  equalVec(art.rover.body.position.toArray(),[s.rover.x,s.rover.y,s.rover.z]);
  assert(art.prints.mesh.geometry.drawRange.count>count);
  v.dispose();gpu.close()
});

test('Malformed historical rows and current saves never acquire a write generation, cross scopes or create a replacement',()=>{
  const c=context(),f=field(c,'near',true),m=proof(c);
  for(const mutate of [
    a=>a.site='far',a=>a.scope='bogus',a=>a.lens.q[1]=NaN,a=>a.lens.eye[1]++,
    a=>a.lens.eye.length=4,a=>{delete a.lens.eye[2];a.lens.eye.bad=0},a=>a.lens.near=0,a=>a.lens.axis.fill(0),a=>a.lens.fov=1e9,
    a=>a.mission.stars29[1]=a.mission.stars29[2],
    a=>a.mission.result.absoluteTime=Infinity,a=>a.mission.result.earthVisible=false,a=>a.mission.window={},
    a=>a.world=null,a=>a.world='x'.repeat(65537),a=>a.world=a.world.replace('"boosters":3','"boosters":8'),
    a=>a.view='rover',a=>a.film.push([0,1]),a=>a.panel={},a=>a.inject=()=>{},
  ]){
    const bad=clone(m);mutate(bad);assert(!validMoon29(bad),String(mutate));assert(!nowMoon29(c,bad));
    assert.throws(()=>new MoonMemory29(c,bad),/invalid/)
  }
  f.active=false;
  const k=f.workshopStore.key+m.site;
  c.rows.set(f.liveStore.key+m.site,m.world);
  c.rows.set(f.trainingStore.key+m.site,m.world);
  c.rows.set(k,'{');
  const before=clone([...c.rows]);
  assert(!nowMoon29(c,m));
  const view=new MoonMemory29(c,m);assert(!view.available);assert(!view.draw(false));
  assert(!view.view);assert(view.past.station.h);view.dispose();
  assert.deepEqual([...c.rows],before);assert.equal(f.liveStore.known.size,0);assert.equal(f.trainingStore.known.size,0);
  c.rows.delete(k);assert(!nowMoon29(c,m));assert(validMoon29(m));
  const m2=clone(m);m2.world=JSON.stringify({...JSON.parse(m.world),feet:{x:0,z:0,yaw:0}});
  assert(!validMoon29(m2))
});

test('A true surface landing replay retains its recorded approach, and scrub never constructs a second ship',()=>{
  const c=context(),f=field(c),gpu=rig(c);
  f.replayTime=-1.125;
  const m=proof(c),v=new MoonMemory29(c,m);
  assert(v.mark>5&&v.mark<=6);assert.equal(v.duration,v.mark);
  v.draw(true,{at:0});
  const a=v.view.art,pre=a.ground.aircraft.y,eye=a.group.position.toArray();
  assert(!a.ladder.visible);
  v.draw(true,{at:v.mark});assert(a.ground.aircraft.y<pre);near(a.ground.aircraft.y,m.film.at(-1)[2]);
  equalVec(eye,a.group.position.toArray());v.draw(false);assert(a.ladder.visible);
  v.draw(true,{at:0});near(a.ground.aircraft.y,pre);
  assert.equal(v.view.v.near.children.filter(x=>x===c.craft.group).length,1);
  v.dispose();gpu.close()
});

test('Terminal chase, cockpit, belly and overhead photos match the actual flight camera on a portrait screen',()=>{
  const c=context();c.camera.aspect=.65;
  const gpu=rig(c),p=c.pilot22,s=create22({site:'near'});
  Object.assign(p,{active:true,practice:true,mission:practice21.near,s,ui:{draw(){}},trail:[]});
  for(let i=0;i<19;i++){
    p.trail.push([s.elapsed,s.x,s.y,s.pitch,s.nozzle,s.throttle,s.gear,s.z,s.yaw,s.roll,s.gimbalPitch,s.gimbalYaw]);
    step22(s,{},.1)
  }
  c.mem29={requested:true};
  for(const camera of ['chase','cockpit','down','map']){
    p.camera=camera;p.active=true;
    const live=new PilotView22(c);
    live.draw(p,{},0,{});const original=gpu.calls.at(-1);
    assert(!live.aim.ring.visible);
    const m=proof(c);assert.equal(m.camera,camera);assert.equal(m.view,camera);
    live.dispose();gpu.restored();p.active=false;
    assert(nowMoon29(c,m));const v=new MoonMemory29(c,m);v.draw(true,{at:v.mark},500);
    equalVec(original.q,gpu.calls.at(-1).q);equalVec(original.projection,gpu.calls.at(-1).projection);
    assert.equal(original.ship,gpu.calls.at(-1).ship);
    if(camera==='chase'||camera==='map')assert(v.mark>0);
    else assert(!v.mark);
    v.draw(false);assert(!c.craft.group.visible);assert(!v.view.art.ladder.visible);
    v.dispose();gpu.restored()
  }
  assert.equal(c.rows.size,0);gpu.close()
});

test('Accepted Moon 19 transfer and lunar surface retain real camera optics, clock and eclipse geometry',()=>{
  const c=context(),gpu=rig(c);
  const plan=planLunar19({route:'land',site:'near',prop:30000,epoch:415});
  const flight=startLunar19(plan);
  const m=c.moon19.m={owns:true,plan,camera:'chase',result:readLunar19(flight),started:370,
    window:{basis:{radial:[1,0,0],normal:[0,0,1],prograde:[0,1,0]}}};
  for(const time of [3200,plan.landingTime+2]){
    m.result=advanceLunar19(flight,time-flight.at);
    for(const camera of ['chase','cockpit','earth','moon']){
      m.camera=camera;m.owns=true;
      const live=new LunarView19(c);live.draw(m,5);
      const before=clone(m.result),original=gpu.calls.at(-1),sun=c.earth.read.sun;
      const shot=proof(c);assert.equal(shot.view,'space');assert.equal(shot.camera,camera);
      live.dispose();gpu.restored();m.owns=false;
      const view=new MoonMemory29(c,shot);view.draw(true,{},5000);
      const still=gpu.calls.at(-1);equalVec(still.q,original.q);equalVec(still.projection,original.projection);
      equalVec(sun,c.earth.read.sun);equalVec(still.shipPos,original.shipPos);
      view.draw(false);
      assert.equal(c.earth.time,c.core.s.t);assert(!c.craft.group.visible);
      if(view.view.surface)assert(view.view.surface.children[0].material.uniforms.uShip19.value.y>=64);
      view.draw(true,{yaw:.39});assert.notDeepEqual(gpu.calls.at(-1).q,original.q);
      assert.deepEqual(m.result,before);view.dispose();gpu.restored()
    }
  }
  m.owns=true;m.camera='chart';assert.equal(captureMoon29(c),null);gpu.close()
});

test('Headset: recover the photographed left eye on desktop, keep the live tracked pose in stereo',()=>{
  const c=context(),f=field(c);
  const desktop=proof(c);
  const comfort=observerLens29(desktop.lens,{},true,true);
  near(comfort.look.y,0);near(Math.atan2(comfort.look.z,comfort.look.x),f.s.yaw+.11);
  const left={eye:'left',transform:{orientation:{x:0,y:Math.sin(.23),z:0,w:Math.cos(.23)},position:{x:-.032,y:.08,z:.1}},
    projectionMatrix:new T.PerspectiveCamera(86,1,.03,1000).projectionMatrix.toArray()};
  left.projectionMatrix[8]=.116;left.projectionMatrix[9]=-.08;
  c.xr={active:true,viewFov:90,pose:{views:[left]},origin:{x:0,y:0,z:0,c:1,s:0}};
  const a=proof(c),flat=observerLens29(a.lens),stereo=observerLens29(a.lens,{},true);
  equalVec(stereo.eye.toArray(),[f.s.x,f.s.y+1.68,f.s.z]);
  near(flat.eye.distanceTo(stereo.eye),Math.hypot(.032,.08,.1));near(flat.fov,86);
  near(flat.look.angleTo(stereo.look),.46);
  const camera=new T.PerspectiveCamera();
  framing29(camera,flat,{camera:c.camera});camera.updateProjectionMatrix();
  near(camera.projectionMatrix.elements[8],.116);near(camera.projectionMatrix.elements[9],-.08);
  framing29(camera,stereo,c);assert(!camera.view.enabled);
  delete c.xr.origin;assert.equal(captureMoon29(c),null)
});

test('A far-side jet photograph in the flight save has a fixed lunar eye after boarding at another epoch',()=>{
  const c=context(),f=field(c,'far'),a=f.station;
  const plan=planLunar19({route:'land',site:'far',prop:30000,epoch:1780});
  const flight=startLunar19(plan),result=advanceLunar19(flight,plan.landingTime+25);
  assert.equal(result.phase,'surface');
  f.practice=false;f.mission={plan,result,started:115,window:{basis:{radial:[1,0,0],prograde:[0,1,0],normal:[0,0,1]}}};
  assert(action21(a.s,'jet'));step(a,24,{vertical:1});
  const m=proof(c);
  assert.equal(m.scope,'flight');assert.equal(m.view,'jet');assert(m.lens.eye[1]>3);
  assert(action21(a.s,'recover'));assert(action21(a.s,'board'));
  f.active=false;assert.equal(f.liveStore.read('far'),null);assert(f.liveStore.write(f.world));
  c.core.s.t=result.absoluteTime+170000;
  const saved=encode23(f.world),gpu=rig(c),view=new MoonMemory29(c,m);
  const local=()=>{
    const group=view.view.art.group,inv=group.quaternion.clone().invert();
    return {q:view.view.v.camera.quaternion.clone().premultiply(inv),
      p:group.position.clone().negate().applyQuaternion(inv).toArray()}
  };
  view.draw(true,{yaw:.51});assert(!gpu.calls.at(-1).visible);
  const old=local(),direction=clone(c.earth.read.sun);
  near(c.earth.time,result.absoluteTime);
  view.draw(false,{yaw:.51});const now=local();
  assert(!gpu.calls.at(-1).visible);assert(!c.craft.group.visible);assert(view.view.art.group.visible);
  equalVec(direction,c.earth.read.sun);equalVec(old.p,now.p);equalVec(now.p,m.lens.eye);
  near(old.q.angleTo(now.q),0,1e-6);near(c.earth.time,c.core.s.t);
  view.dispose();gpu.close();
  assert.equal(encode23(f.world),saved);assert.equal(encode23(f.liveStore.peek('far')),saved)
});

test('Earth rotation on a subsequent launch cannot rotate the earlier stellar catalogue',()=>{
  const c=context(),f=field(c),previous=sky.k;
  f.mission={...f.mission,window:{basis:{radial:[1,0,0],prograde:[0,1,0],normal:[0,0,1]}}};
  try{
    sky.k={j2000Xe:1,j2000Xn:0,j2000Xu:0,j2000Ye:0,j2000Yn:1,j2000Yu:0,j2000Ze:0,j2000Zn:0,j2000Zu:1};
    const m=proof(c),original=clone(m.mission.stars29);
    Object.assign(sky.k,{j2000Xe:0,j2000Xn:1,j2000Ye:-1,j2000Yn:0});
    assert.notDeepEqual(lunarStars29(f.mission),original);
    assert.deepEqual(lunarStars29(m.mission),original)
  }finally{sky.k=previous}
});

test('A raised left photo stroke never jumps or adds jet thrust, including partial analog pull and release',()=>{
  const q=new Memories29({home24:{active:false,album:{photos:[]}},moon21:{active:true}});
  q.eligible=()=>true;
  const pad=new MoonPad21(),s=fresh23('near').s;
  const source=()=>({gamepad:{buttons:Array.from({length:6},()=>({value:0,pressed:false})),axes:[0,0,0,0]}});
  const left=source(),right=source();
  const sample=(source,y)=>{
    const pos=[0,y,-.3],quat=[0,0,0,1];
    return {source,...xrButtons(source.gamepad),pos,quat,ray:{pos,quat}}
  };
  const xr={origin:{x:0,y:0,z:0,s:0,c:1},session:{visibilityState:'visible'},
    pose:{transform:{position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}}}};
  let photos=0,t=0;
  function read(value=0,y=.09){
    left.gamepad.buttons[0]={pressed:value>.65,value};
    xr.left=sample(left,y);xr.right=sample(right,-.24);
    q.controller(xr);
    if(q.requested){photos++;q.requested=null}
    return pad.read(xr,s,false,t+=20,()=>null)
  }
  read();
  for(const pressure of [.21,.86,1,1,.5,.12,0])assert.equal(read(pressure).action,undefined);
  assert.equal(photos,1);assert(s.grounded);
  assert(action21(s,'jet'));read();
  const neutral=clone(s);
  for(const pressure of [.16,.59,.81,.92,1,1,.95,.6,.48,.09,0]){
    const cmd=read(pressure,photos===1?.08:-.22);
    assert(!cmd.paused);assert.equal(cmd.vertical,0);assert.equal(cmd.action,undefined);
    step21(s,cmd,.02);step21(neutral,{},.02)
  }
  assert.equal(photos,2);assert.deepEqual(s,neutral);
  assert(read(.92,-.22).vertical>.87);read(0,-.22);assert.equal(photos,2);
  assert(action21(s,'jet'));read(0,-.22);
  assert.equal(read(1,-.22).action,'jump');assert.equal(photos,2)
});
